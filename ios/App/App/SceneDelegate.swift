// The iPhone app's one window (Info.plist declares this scene): Capacitor's web view showing
// the game from web/, through the app's own view controller, which registers the app's
// plugin before Capacitor starts (MainViewController in PhonePlugin.swift; the Android twin
// is MainActivity.java). Invite links whoshotit://join/<CODE> are handed on to Capacitor
// unchanged (SceneDelegateProxy), which passes them to the game (`appUrlOpen` in web/js/phone.js).

import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        // The app's own view controller registers the app's plugin (PhonePlugin.swift).
        window?.rootViewController = MainViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
