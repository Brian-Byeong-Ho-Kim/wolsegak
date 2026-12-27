import SwiftUI
import WebKit

/// 월세각 웹 페이지를 앱 안에서 보여 준다. 페이지가 없으면(404 등) onMissing을 부른다.
struct WebPage: UIViewRepresentable {
    let url: URL
    var onMissing: (() -> Void)? = nil

    func makeCoordinator() -> Coord { Coord(onMissing) }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        let w = WKWebView(frame: .zero, configuration: cfg)
        w.navigationDelegate = context.coordinator
        w.uiDelegate = context.coordinator
        w.allowsBackForwardNavigationGestures = true
        w.scrollView.contentInsetAdjustmentBehavior = .never   // 여백은 SwiftUI가 맡는다
        w.isOpaque = false
        w.backgroundColor = UIColor(Theme.bg)
        w.load(URLRequest(url: url))
        return w
    }
    func updateUIView(_ w: WKWebView, context: Context) {}

    final class Coord: NSObject, WKNavigationDelegate, WKUIDelegate {
        let onMissing: (() -> Void)?
        init(_ m: (() -> Void)?) { onMissing = m }

        func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
            if r.isForMainFrame, let h = r.response as? HTTPURLResponse, h.statusCode >= 400, let m = onMissing {
                decisionHandler(.cancel); DispatchQueue.main.async { m() }; return
            }
            decisionHandler(.allow)
        }
        // 외부 사이트(직방·쿠팡 등)는 사파리로
        func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            if let u = a.request.url, a.navigationType == .linkActivated, let h = u.host, !h.hasSuffix("wolsegak.com") {
                UIApplication.shared.open(u); decisionHandler(.cancel); return
            }
            decisionHandler(.allow)
        }
        // target=_blank 링크
        func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let u = a.request.url { if u.host?.hasSuffix("wolsegak.com") == true { w.load(a.request) } else { UIApplication.shared.open(u) } }
            return nil
        }
    }
}

/// 시세 상세: 웹 페이지가 있으면 웹으로, 없으면 앱 화면으로
struct PriceWebDetail: View {
    let place: Place
    @EnvironmentObject private var router: Router
    @State private var missing = false

    var body: some View {
        Group {
            if missing || place.web == nil { PriceDetailView(place: place) }
            else {
                WebPage(url: SiteData.site.appendingPathComponent(String(place.web!.dropFirst()))) { missing = true }
                    .background(Theme.bg)
                    .navigationTitle("\(place.label) 시세")
                    .navigationBarTitleDisplayMode(.inline)
                    .safeAreaInset(edge: .bottom) {
                        Button("이 근처 방 비교하기") { router.compare(place) }
                            .buttonStyle(PrimaryButton()).padding(.horizontal, 20).padding(.vertical, 10).background(Theme.bg)
                    }
            }
        }
    }
}
