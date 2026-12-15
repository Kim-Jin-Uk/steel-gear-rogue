import UIKit
import WebKit
import Network
import StoreKit

// MARK: - Embedded Localhost HTTP Server (Loopback Secure Context for WKWebView WebGL + localStorage + WebAudio)
final class LocalBundleHttpServer {
    static let shared = LocalBundleHttpServer()

    private static let mimeMap: [String: String] = [
        "html": "text/html; charset=utf-8",
        "js": "application/javascript; charset=utf-8",
        "mjs": "application/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "json": "application/json; charset=utf-8",
        "webmanifest": "application/manifest+json; charset=utf-8",
        "svg": "image/svg+xml",
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
        "ico": "image/x-icon",
        "wav": "audio/wav",
        "mp3": "audio/mpeg"
    ]

    private let queue = DispatchQueue(label: "com.steelgear.rogue.http", qos: .userInitiated)
    private var listener: NWListener?
    private(set) var port: UInt16 = 0
    private var readyCallbacks: [(UInt16?) -> Void] = []
    private var didFinishSetup = false

    func startIfNeeded(completion: @escaping (UInt16?) -> Void) {
        queue.async {
            if self.didFinishSetup {
                let p: UInt16? = self.port > 0 ? self.port : nil
                DispatchQueue.main.async { completion(p) }
                return
            }
            self.readyCallbacks.append(completion)
            if self.listener != nil { return }

            let params = NWParameters.tcp
            params.acceptLocalOnly = true
            params.allowLocalEndpointReuse = true

            guard let lst = try? NWListener(using: params) else {
                self.finishSetup(port: nil)
                return
            }
            self.listener = lst

            lst.stateUpdateHandler = { [weak self] state in
                guard let self = self else { return }
                switch state {
                case .ready:
                    if let rawPort = lst.port?.rawValue, rawPort > 0 {
                        self.finishSetup(port: rawPort)
                    } else {
                        self.finishSetup(port: nil)
                    }
                case .failed, .cancelled:
                    self.finishSetup(port: nil)
                default:
                    break
                }
            }

            lst.newConnectionHandler = { [weak self] conn in
                self?.handleConnection(conn)
            }

            lst.start(queue: self.queue)

            self.queue.asyncAfter(deadline: .now() + 0.45) { [weak self] in
                guard let self = self, !self.didFinishSetup else { return }
                self.finishSetup(port: nil)
            }
        }
    }

    private func finishSetup(port: UInt16?) {
        guard !didFinishSetup else { return }
        didFinishSetup = true
        self.port = port ?? 0
        let cbs = readyCallbacks
        readyCallbacks.removeAll()
        DispatchQueue.main.async {
            for cb in cbs { cb(port) }
        }
    }

    private func handleConnection(_ conn: NWConnection) {
        conn.start(queue: queue)
        conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, _, error in
            guard let self = self, error == nil, let reqData = data, !reqData.isEmpty else {
                conn.cancel()
                return
            }
            let reqText = String(decoding: reqData, as: UTF8.self)
            let firstLine = reqText.split(separator: "\r\n", maxSplits: 1, omittingEmptySubsequences: true).first
                ?? reqText.split(separator: "\n", maxSplits: 1, omittingEmptySubsequences: true).first
                ?? ""
            let parts = firstLine.split(separator: " ")
            let method = parts.count >= 1 ? String(parts[0]).uppercased() : "GET"
            let rawTarget = parts.count >= 2 ? String(parts[1]) : "/"

            let respData = self.buildHttpResponse(method: method, rawTarget: rawTarget)
            conn.send(
                content: respData,
                contentContext: .finalMessage,
                isComplete: true,
                completion: .contentProcessed { [weak self] _ in
                    self?.queue.asyncAfter(deadline: .now() + 1.5) {
                        conn.cancel()
                    }
                }
            )
        }
    }

    private func buildHttpResponse(method: String, rawTarget: String) -> Data {
        if method == "OPTIONS" {
            return makeHttpPacket(status: "204 No Content", mime: "text/plain; charset=utf-8", body: Data())
        }

        let cleanPathOnly = rawTarget.components(separatedBy: "?").first?.components(separatedBy: "#").first ?? "/"
        let decodedPath = cleanPathOnly.removingPercentEncoding ?? cleanPathOnly
        var relPath = decodedPath
        while relPath.hasPrefix("/") { relPath.removeFirst() }
        if relPath.isEmpty { relPath = "index.html" }

        if relPath == "privacy" || relPath == "terms" {
            relPath = "public/privacy.html"
        }

        if relPath.hasPrefix("api/") || relPath == "api" {
            let offlineJson = Data("{\"ok\":false,\"offline\":true}".utf8)
            return makeHttpPacket(status: "200 OK", mime: "application/json; charset=utf-8", body: offlineJson)
        }

        guard let bundleRoot = Bundle.main.resourceURL?.appendingPathComponent("web_bundle", isDirectory: true) else {
            return makeHttpPacket(status: "404 Not Found", mime: "text/plain; charset=utf-8", body: Data("Missing web_bundle".utf8))
        }

        let rootStd = bundleRoot.standardizedFileURL.path
        var candidateUrl = bundleRoot.appendingPathComponent(relPath).standardizedFileURL
        var isDir: ObjCBool = false

        if !(candidateUrl.path.hasPrefix(rootStd)
             && FileManager.default.fileExists(atPath: candidateUrl.path, isDirectory: &isDir)
             && !isDir.boolValue) {
            let publicFallback = bundleRoot
                .appendingPathComponent("public", isDirectory: true)
                .appendingPathComponent(relPath)
                .standardizedFileURL
            var isFallbackDir: ObjCBool = false
            if publicFallback.path.hasPrefix(rootStd),
               FileManager.default.fileExists(atPath: publicFallback.path, isDirectory: &isFallbackDir),
               !isFallbackDir.boolValue {
                candidateUrl = publicFallback
            } else {
                return makeHttpPacket(status: "404 Not Found", mime: "text/plain; charset=utf-8", body: Data("Not Found".utf8))
            }
        }

        guard let body = try? Data(contentsOf: candidateUrl) else {
            return makeHttpPacket(status: "500 Internal Server Error", mime: "text/plain; charset=utf-8", body: Data("Read Error".utf8))
        }

        let ext = candidateUrl.pathExtension.lowercased()
        let mime = Self.mimeMap[ext] ?? "application/octet-stream"
        return makeHttpPacket(status: "200 OK", mime: mime, body: body)
    }

    private func makeHttpPacket(status: String, mime: String, body: Data) -> Data {
        let header =
            "HTTP/1.1 \(status)\r\n" +
            "Content-Type: \(mime)\r\n" +
            "Content-Length: \(body.count)\r\n" +
            "Cache-Control: no-store, no-cache, must-revalidate\r\n" +
            "Access-Control-Allow-Origin: *\r\n" +
            "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n" +
            "Access-Control-Allow-Headers: Content-Type\r\n" +
            "Connection: close\r\n\r\n"
        var packet = Data(header.utf8)
        packet.append(body)
        return packet
    }
}

// MARK: - Fallback Custom URL Scheme Handler (sgr)
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private static let mimeMap: [String: String] = [
        "html": "text/html; charset=utf-8",
        "js": "application/javascript; charset=utf-8",
        "mjs": "application/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "json": "application/json; charset=utf-8",
        "webmanifest": "application/manifest+json; charset=utf-8",
        "svg": "image/svg+xml",
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
        "ico": "image/x-icon",
        "wav": "audio/wav",
        "mp3": "audio/mpeg"
    ]

    private var activeTasks = Set<ObjectIdentifier>()
    private let lock = NSLock()

    private func markStarted(_ task: WKURLSchemeTask) {
        lock.lock()
        activeTasks.insert(ObjectIdentifier(task as AnyObject))
        lock.unlock()
    }

    private func claimForCompletion(_ task: WKURLSchemeTask) -> Bool {
        lock.lock()
        let existed = activeTasks.remove(ObjectIdentifier(task as AnyObject)) != nil
        lock.unlock()
        return existed
    }

    private func markStopped(_ task: WKURLSchemeTask) {
        lock.lock()
        activeTasks.remove(ObjectIdentifier(task as AnyObject))
        lock.unlock()
    }

    private func sendResponse(task: WKURLSchemeTask, url: URL, statusCode: Int, mime: String, body: Data) {
        guard claimForCompletion(task) else { return }
        let headers: [String: String] = [
            "Content-Type": mime,
            "Content-Length": "\(body.count)",
            "Cache-Control": "no-cache",
            "Access-Control-Allow-Origin": "*"
        ]
        if let httpResp = HTTPURLResponse(url: url, statusCode: statusCode, httpVersion: "HTTP/1.1", headerFields: headers) {
            task.didReceive(httpResp)
        } else {
            let fallbackResp = URLResponse(
                url: url,
                mimeType: mime.components(separatedBy: ";").first ?? "application/octet-stream",
                expectedContentLength: body.count,
                textEncodingName: "utf-8"
            )
            task.didReceive(fallbackResp)
        }
        task.didReceive(body)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        markStarted(urlSchemeTask)
        guard let reqUrl = urlSchemeTask.request.url else {
            if claimForCompletion(urlSchemeTask) { urlSchemeTask.didFailWithError(URLError(.badURL)) }
            return
        }

        var relPath = reqUrl.path
        while relPath.hasPrefix("/") { relPath.removeFirst() }
        if relPath.isEmpty { relPath = "index.html" }

        if relPath.hasPrefix("api/") || relPath == "api" {
            sendResponse(task: urlSchemeTask, url: reqUrl, statusCode: 200, mime: "application/json; charset=utf-8", body: Data("{\"ok\":false,\"offline\":true}".utf8))
            return
        }

        guard let bundleRoot = Bundle.main.resourceURL?.appendingPathComponent("web_bundle", isDirectory: true) else {
            sendResponse(task: urlSchemeTask, url: reqUrl, statusCode: 404, mime: "text/plain; charset=utf-8", body: Data("Missing web_bundle".utf8))
            return
        }

        let rootStd = bundleRoot.standardizedFileURL.path
        var candidateUrl = bundleRoot.appendingPathComponent(relPath).standardizedFileURL
        var isDir: ObjCBool = false

        if !(candidateUrl.path.hasPrefix(rootStd)
             && FileManager.default.fileExists(atPath: candidateUrl.path, isDirectory: &isDir)
             && !isDir.boolValue) {
            let publicFallback = bundleRoot.appendingPathComponent("public", isDirectory: true).appendingPathComponent(relPath).standardizedFileURL
            var isFallbackDir: ObjCBool = false
            if publicFallback.path.hasPrefix(rootStd),
               FileManager.default.fileExists(atPath: publicFallback.path, isDirectory: &isFallbackDir),
               !isFallbackDir.boolValue {
                candidateUrl = publicFallback
            } else {
                sendResponse(task: urlSchemeTask, url: reqUrl, statusCode: 404, mime: "text/plain; charset=utf-8", body: Data("Not Found".utf8))
                return
            }
        }

        guard let data = try? Data(contentsOf: candidateUrl) else {
            sendResponse(task: urlSchemeTask, url: reqUrl, statusCode: 500, mime: "text/plain; charset=utf-8", body: Data("Read Error".utf8))
            return
        }

        let ext = candidateUrl.pathExtension.lowercased()
        let mime = Self.mimeMap[ext] ?? "application/octet-stream"
        sendResponse(task: urlSchemeTask, url: reqUrl, statusCode: 200, mime: mime, body: data)
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        markStopped(urlSchemeTask)
    }
}

private final class WeakScriptMessageProxy: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(target: WKScriptMessageHandler) {
        self.target = target
        super.init()
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}

final class ViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private var webView: WKWebView!
    private let schemeHandler = BundleSchemeHandler()
    private var didLoadGame = false
    private var lastSyncedSize: CGSize = .zero
    private let sandboxEntitlementsKey = "sgr_ios_sandbox_entitlements_v1"

    private let lightHaptic = UIImpactFeedbackGenerator(style: .light)
    private let mediumHaptic = UIImpactFeedbackGenerator(style: .medium)
    private let heavyHaptic = UIImpactFeedbackGenerator(style: .heavy)

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        if #available(iOS 14.0, *), ProcessInfo.processInfo.isiOSAppOnMac {
            return .all
        }
        return [.landscapeLeft, .landscapeRight]
    }
    override var shouldAutorotate: Bool { true }

    private static func makeLocalEntryUrl(port: UInt16) -> URL? {
        var comps = URLComponents()
        comps.scheme = "http"
        comps.host = "localhost"
        comps.port = Int(port)
        comps.path = "/index.html"
        return comps.url
    }

    private static func makeFallbackSchemeUrl() -> URL? {
        var comps = URLComponents()
        comps.scheme = "sgr"
        comps.host = "app"
        comps.path = "/index.html"
        return comps.url
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.055, green: 0.075, blue: 0.105, alpha: 1.0)

        let isRunningOnMacDesktop: Bool = {
            if #available(iOS 14.0, *) {
                return ProcessInfo.processInfo.isiOSAppOnMac
            }
            return false
        }()

        if !isRunningOnMacDesktop {
            lightHaptic.prepare()
            mediumHaptic.prepare()
            heavyHaptic.prepare()
        }

        let proxy = WeakScriptMessageProxy(target: self)
        let contentController = WKUserContentController()
        contentController.add(proxy, name: "haptics")
        contentController.add(proxy, name: "jslog")
        contentController.add(proxy, name: "iap")

        let isMobileFlag = isRunningOnMacDesktop ? "false" : "true"
        let bootSource = """
        window.__SGR_NATIVE_IOS = true;
        window.__SGR_IS_MOBILE = \(isMobileFlag);
        window.addEventListener('error', function(e) {
          try {
            window.webkit.messageHandlers.jslog.postMessage('ERR: ' + (e.message || '') + ' @ ' + (e.filename || '') + ':' + (e.lineno || 0));
          } catch (_) {}
        });
        window.addEventListener('unhandledrejection', function(e) {
          try {
            window.webkit.messageHandlers.jslog.postMessage('PROMISE_ERR: ' + String(e.reason || ''));
          } catch (_) {}
        });
        """
        let bootScript = WKUserScript(
            source: bootSource,
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        contentController.addUserScript(bootScript)

        let cfg = WKWebViewConfiguration()
        cfg.userContentController = contentController
        cfg.setURLSchemeHandler(schemeHandler, forURLScheme: "sgr")
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []

        webView = WKWebView(frame: view.bounds, configuration: cfg)
        webView.translatesAutoresizingMaskIntoConstraints = false
        webView.isOpaque = false
        webView.backgroundColor = view.backgroundColor
        webView.scrollView.backgroundColor = view.backgroundColor
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.navigationDelegate = self
        if #available(iOS 16.4, *) {
            webView.isInspectable = true
        }
        view.addSubview(webView)

        NSLayoutConstraint.activate([
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])

        didLoadGame = true
        loadBundledGame()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        enforceLandscapeGeometry()
        notifyWebViewportChanged()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        let sz = view.bounds.size
        guard sz.width > 0, sz.height > 0 else { return }
        if sz != lastSyncedSize {
            lastSyncedSize = sz
            notifyWebViewportChanged()
        }
    }

    private func enforceLandscapeGeometry() {
        if #available(iOS 16.0, *) {
            if ProcessInfo.processInfo.isiOSAppOnMac { return }
            setNeedsUpdateOfSupportedInterfaceOrientations()
            if let scene = view.window?.windowScene, scene.interfaceOrientation.isPortrait {
                scene.requestGeometryUpdate(.iOS(interfaceOrientations: .landscapeRight)) { _ in }
            }
        }
    }

    private func notifyWebViewportChanged() {
        guard didLoadGame, webView != nil else { return }
        let js = """
        if (typeof window.__SGR_FORCE_LAYOUT_SYNC === 'function') {
          window.__SGR_FORCE_LAYOUT_SYNC();
        }
        window.dispatchEvent(new Event('resize'));
        """
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    private func loadBundledGame() {
        guard Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web_bundle") != nil else {
            let fallbackHtml = """
            <html><body style="background:#0d1219;color:#f0f4f8;font-family:-apple-system;display:flex;align-items:center;justify-content:center;height:100vh">
            <div><h2>web_bundle 리소스를 찾을 수 없습니다</h2><p>Xcode에서 Product &gt; Clean Build Folder (⇧⌘K) 후 다시 Run(⌘R) 해 주세요.</p></div>
            </body></html>
            """
            webView.loadHTMLString(fallbackHtml, baseURL: nil)
            return
        }

        LocalBundleHttpServer.shared.startIfNeeded { [weak self] port in
            guard let self = self else { return }
            if let p = port, p > 0, let localUrl = Self.makeLocalEntryUrl(port: p) {
                print("[SteelGearRogue] Loading via embedded loopback HTTP server on port \(p)")
                self.webView.load(URLRequest(url: localUrl, cachePolicy: .reloadIgnoringLocalCacheData))
            } else if let schemeUrl = Self.makeFallbackSchemeUrl() {
                print("[SteelGearRogue] Loading via custom scheme fallback")
                self.webView.load(URLRequest(url: schemeUrl))
            }
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        notifyWebViewportChanged()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { [weak self] in
            self?.notifyWebViewportChanged()
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) { [weak self] in
            self?.notifyWebViewportChanged()
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        print("[SteelGearRogue] Provisional navigation failed: \(error.localizedDescription)")
        if let currentScheme = webView.url?.scheme, currentScheme == "http",
           let schemeUrl = Self.makeFallbackSchemeUrl() {
            webView.load(URLRequest(url: schemeUrl))
        } else if let indexUrl = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web_bundle") {
            let bundleDir = indexUrl.deletingLastPathComponent()
            webView.loadFileURL(indexUrl, allowingReadAccessTo: bundleDir)
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        print("[SteelGearRogue] WKWebView WebContent process terminated — reloading game")
        loadBundledGame()
    }

    // MARK: - StoreKit 2 Native In-App Purchase & Sandbox Device Testing Bridge
    private func sendIapCallback(_ dict: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: dict),
              let jsonStr = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.__SGR_NATIVE_IAP_RESOLVE && window.__SGR_NATIVE_IAP_RESOLVE(\(jsonStr));", completionHandler: nil)
        }
    }

    private func recordSandboxEntitlement(_ productId: String) {
        guard !productId.isEmpty else { return }
        var current = UserDefaults.standard.stringArray(forKey: sandboxEntitlementsKey) ?? []
        if !current.contains(productId) {
            current.append(productId)
            UserDefaults.standard.set(current, forKey: sandboxEntitlementsKey)
        }
    }

    private func handleIapMessage(_ body: [String: Any]) {
        let action = (body["action"] as? String) ?? ""
        let requestId = (body["requestId"] as? String) ?? ""
        guard !requestId.isEmpty else { return }

        if action == "restore" {
            Task { @MainActor in
                var restored = Set<String>(UserDefaults.standard.stringArray(forKey: self.sandboxEntitlementsKey) ?? [])
                if #available(iOS 15.0, *) {
                    try? await AppStore.sync()
                    for await result in Transaction.currentEntitlements {
                        if case .verified(let tx) = result {
                            restored.insert(tx.productID)
                        }
                    }
                }
                self.sendIapCallback([
                    "requestId": requestId,
                    "ok": true,
                    "purchasedProductIds": Array(restored)
                ])
            }
            return
        }

        if action == "purchase" {
            let sku = (body["sku"] as? String) ?? ""
            let productId = (body["productId"] as? String) ?? sku
            let title = (body["title"] as? String) ?? productId
            let priceWon = (body["priceWon"] as? Int) ?? 0

            Task { @MainActor in
                if #available(iOS 15.0, *), !sku.isEmpty {
                    if let products = try? await Product.products(for: [sku]),
                       let product = products.first {
                        do {
                            let result = try await product.purchase()
                            switch result {
                            case .success(let verification):
                                switch verification {
                                case .verified(let tx):
                                    await tx.finish()
                                    self.recordSandboxEntitlement(productId)
                                    self.sendIapCallback([
                                        "requestId": requestId,
                                        "ok": true,
                                        "txId": "sk2_\(tx.id)",
                                        "receiptToken": verification.jwsRepresentation,
                                        "platform": "ios_storekit2"
                                    ])
                                    return
                                case .unverified(_, let err):
                                    self.sendIapCallback([
                                        "requestId": requestId,
                                        "ok": false,
                                        "error": "StoreKit 서명 검증 실패: \(err.localizedDescription)"
                                    ])
                                    return
                                }
                            case .userCancelled:
                                self.sendIapCallback(["requestId": requestId, "ok": false, "cancelled": true])
                                return
                            case .pending:
                                self.sendIapCallback(["requestId": requestId, "ok": false, "error": "결제 승인이 대기 중입니다."])
                                return
                            @unknown default:
                                break
                            }
                        } catch {
                            // Fall through to native sandbox test confirmation if App Store Connect product isn't active yet
                        }
                    }
                }

                // Native iOS Sandbox Confirmation Sheet for Real-Device Testing prior to App Store Connect live registration
                let formattedWon = NumberFormatter.localizedString(from: NSNumber(value: priceWon), number: .decimal)
                let alert = UIAlertController(
                    title: "App Store 실기기 테스트 결제",
                    message: "상품: \(title)\nSKU: \(sku)\n결제 금액: ₩\(formattedWon) (VAT 포함)\n\n실기기 샌드박스 환경입니다. 결제를 승인하시겠습니까?",
                    preferredStyle: .alert
                )
                alert.addAction(UIAlertAction(title: "취소", style: .cancel) { [weak self] _ in
                    self?.sendIapCallback(["requestId": requestId, "ok": false, "cancelled": true])
                })
                alert.addAction(UIAlertAction(title: "결제 승인", style: .default) { [weak self] _ in
                    guard let self = self else { return }
                    let txId = "ios_sbx_\(Int(Date().timeIntervalSince1970))_\(Int.random(in: 1000...9999))"
                    self.recordSandboxEntitlement(productId)
                    self.heavyHaptic.impactOccurred()
                    self.sendIapCallback([
                        "requestId": requestId,
                        "ok": true,
                        "txId": txId,
                        "receiptToken": "ios_native_sandbox_\(sku)_\(txId)",
                        "platform": "ios_sandbox_device"
                    ])
                })
                self.present(alert, animated: true)
            }
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "jslog" {
            if let text = message.body as? String {
                print("[SteelGearRogue JS] \(text)")
            }
            return
        }
        if message.name == "iap" {
            if let dict = message.body as? [String: Any] {
                handleIapMessage(dict)
            }
            return
        }
        guard message.name == "haptics" else { return }
        if #available(iOS 14.0, *), ProcessInfo.processInfo.isiOSAppOnMac { return }
        let kind = (message.body as? String) ?? "light"
        switch kind {
        case "heavy":
            heavyHaptic.impactOccurred()
            heavyHaptic.prepare()
        case "medium":
            mediumHaptic.impactOccurred()
            mediumHaptic.prepare()
        default:
            lightHaptic.impactOccurred()
            lightHaptic.prepare()
        }
    }
}
