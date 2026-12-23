import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = GameController()
        self.window = window
        window.makeKeyAndVisible()
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        (window?.rootViewController as? GameController)?.pause()
    }
}

final class GameController: UIViewController, WKNavigationDelegate {
    private let game = WKWebView(frame: .zero, configuration: WKWebViewConfiguration())

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func loadView() {
        game.isOpaque = false
        game.backgroundColor = .black
        game.scrollView.contentInsetAdjustmentBehavior = .never
        game.scrollView.isScrollEnabled = false
        game.scrollView.bounces = false
        game.isMultipleTouchEnabled = true
        game.navigationDelegate = self
        view = game
        loadGame()
    }

    private func loadGame() {
        guard let page = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Game") else {
            fatalError("Game resources missing")
        }
        game.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    func pause() {
        game.evaluateJavaScript("window.pause?.()", completionHandler: nil)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loadGame()
    }
}
