import UIKit
import WebKit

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

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let reqUrl = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }
        guard let bundleRoot = Bundle.main.resourceURL?.appendingPathComponent("web_bundle", isDirectory: true) else {
            urlSchemeTask.didFailWithError(URLError(.fileDoesNotExist))
            return
        }

        var relPath = reqUrl.path
        while relPath.hasPrefix("/") { relPath.removeFirst() }
        if relPath.isEmpty { relPath = "index.html" }

        let targetUrl = bundleRoot.appendingPathComponent(relPath).standardizedFileURL
        let rootPrefix = bundleRoot.standardizedFileURL.path
        guard targetUrl.path.hasPrefix(rootPrefix),
              FileManager.default.fileExists(atPath: targetUrl.path),
              let data = try? Data(contentsOf: targetUrl) else {
            let notFound = HTTPURLResponse(
                url: reqUrl,
                statusCode: 404,
                httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": "text/plain; charset=utf-8"]
            )!
            urlSchemeTask.didReceive(notFound)
            urlSchemeTask.didReceive(Data("Not Found".utf8))
            urlSchemeTask.didFinish()
            return
        }

        let ext = targetUrl.pathExtension.lowercased()
        let mime = Self.mimeMap[ext] ?? "application/octet-stream"
        let headers: [String: String] = [
            "Content-Type": mime,
            "Content-Length": "\(data.count)",
            "Cache-Control": "no-cache",
            "Access-Control-Allow-Origin": "*"
        ]
        if let resp = HTTPURLResponse(url: reqUrl, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers) {
            urlSchemeTask.didReceive(resp)
        } else {
            urlSchemeTask.didReceive(URLResponse(url: reqUrl, mimeType: mime, expectedContentLength: data.count, textEncodingName: "utf-8"))
        }
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}
}

final class ViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private var webView: WKWebView!
    private let schemeHandler = BundleSchemeHandler()
    private var didLoadGame = false
    private var lastSyncedSize: CGSize = .zero

    private let lightHaptic = UIImpactFeedbackGenerator(style: .light)
    private let mediumHaptic = UIImpactFeedbackGenerator(style: .medium)
    private let heavyHaptic = UIImpactFeedbackGenerator(style: .heavy)

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { [.landscapeLeft, .landscapeRight] }
    override var preferredInterfaceOrientationForPresentation: UIInterfaceOrientation { .landscapeRight }
    override var shouldAutorotate: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.035, green: 0.047, blue: 0.063, alpha: 1.0)

        lightHaptic.prepare()
        mediumHaptic.prepare()
        heavyHaptic.prepare()

        let contentController = WKUserContentController()
        contentController.add(self, name: "haptics")
        contentController.add(self, name: "jslog")

        let bootSource = """
        window.__SGR_NATIVE_IOS = true;
        window.__SGR_IS_MOBILE = true;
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
        cfg.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")

        webView = WKWebView(frame: view.bounds, configuration: cfg)
        webView.translatesAutoresizingMaskIntoConstraints = false
        webView.isOpaque = true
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
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        enforceLandscapeGeometry()
        if !didLoadGame {
            didLoadGame = true
            loadBundledGame()
        } else {
            notifyWebViewportChanged()
        }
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
        if Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web_bundle") != nil,
           let schemeUrl = URL(string: "sgr://app/index.html") {
            webView.load(URLRequest(url: schemeUrl))
        } else if let indexUrl = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web_bundle") {
            let bundleDir = indexUrl.deletingLastPathComponent()
            webView.loadFileURL(indexUrl, allowingReadAccessTo: bundleDir)
        } else {
            let fallbackHtml = """
            <html><body style="background:#090c10;color:#f0f4f8;font-family:-apple-system;display:flex;align-items:center;justify-content:center;height:100vh">
            <div><h2>web_bundle 리소스를 찾을 수 없습니다</h2><p>Xcode에서 Product &gt; Clean Build Folder (⇧⌘K) 후 다시 Run(⌘R) 해 주세요.</p></div>
            </body></html>
            """
            webView.loadHTMLString(fallbackHtml, baseURL: nil)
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

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        print("[SteelGearRogue] WKWebView WebContent process terminated — reloading game")
        loadBundledGame()
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "jslog" {
            if let text = message.body as? String {
                print("[SteelGearRogue JS] \(text)")
            }
            return
        }
        guard message.name == "haptics" else { return }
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
