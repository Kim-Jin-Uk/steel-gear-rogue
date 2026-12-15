import UIKit
import WebKit

final class ViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private var webView: WKWebView!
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

        // Force mobile production UI flag before scripts execute
        let bootScript = WKUserScript(
            source: "window.__SGR_NATIVE_IOS = true; window.__SGR_IS_MOBILE = true;",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        contentController.addUserScript(bootScript)

        let cfg = WKWebViewConfiguration()
        cfg.userContentController = contentController
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")

        webView = WKWebView(frame: view.bounds, configuration: cfg)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.isOpaque = true
        webView.backgroundColor = view.backgroundColor
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.navigationDelegate = self
        view.addSubview(webView)

        loadBundledGame()
    }

    private func loadBundledGame() {
        if let indexUrl = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web_bundle") {
            let bundleDir = indexUrl.deletingLastPathComponent()
            webView.loadFileURL(indexUrl, allowingReadAccessTo: bundleDir)
        } else {
            let fallbackHtml = """
            <html><body style="background:#090c10;color:#f0f4f8;font-family:-apple-system;display:flex;align-items:center;justify-content:center;height:100vh">
            <div><h2>web_bundle 동기화 필요</h2><p>터미널에서 ./open_in_xcode_or_unity.sh 를 먼저 실행해 주세요.</p></div>
            </body></html>
            """
            webView.loadHTMLString(fallbackHtml, baseURL: nil)
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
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
