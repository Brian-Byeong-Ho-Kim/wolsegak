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
        // 앱 안에서는 웹 페이지 맨 위 머리글(로고·제목·홈 버튼)을 감춘다. 앱 화면에 이미 제목과 탭이 있다.
        cfg.userContentController.addUserScript(WKUserScript(
            source: "if(!/appmap=1/.test(location.search)){var s=document.createElement('style');s.textContent='body>header,header:first-of-type,footer,#umapWrap{display:none!important}button,.chip,.btn{min-height:40px}';document.head.appendChild(s)}",
            injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        let w = WKWebView(frame: .zero, configuration: cfg)
        w.navigationDelegate = context.coordinator
        w.uiDelegate = context.coordinator
        w.allowsBackForwardNavigationGestures = true
        w.scrollView.contentInsetAdjustmentBehavior = .never   // 여백은 SwiftUI가 맡는다
        w.isOpaque = false
        w.backgroundColor = UIColor(Theme.bg)
        // 불러오는 동안 빈 화면 대신 로딩 표시
        let spin = UIActivityIndicatorView(style: .large)
        spin.translatesAutoresizingMaskIntoConstraints = false
        spin.startAnimating()
        w.addSubview(spin)
        NSLayoutConstraint.activate([spin.centerXAnchor.constraint(equalTo: w.centerXAnchor), spin.centerYAnchor.constraint(equalTo: w.centerYAnchor)])
        context.coordinator.spin = spin
        w.load(URLRequest(url: url))
        return w
    }
    func updateUIView(_ w: WKWebView, context: Context) {}

    final class Coord: NSObject, WKNavigationDelegate, WKUIDelegate {
        let onMissing: (() -> Void)?
        init(_ m: (() -> Void)?) { onMissing = m }
        weak var spin: UIActivityIndicatorView?
        func webView(_ w: WKWebView, didFinish n: WKNavigation!) { spin?.stopAnimating() }
        func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { spin?.stopAnimating() }

        func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
            if r.isForMainFrame, let h = r.response as? HTTPURLResponse, h.statusCode >= 400, let m = onMissing {
                decisionHandler(.cancel); DispatchQueue.main.async { m() }; return
            }
            decisionHandler(.allow)
        }
        // 외부 사이트(직방·쿠팡 등)는 사파리로
        func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            // 웹(역 시세 등)의 「판정하기」(/?…from=station)는 앱의 비교 화면으로 연다
            if let u = a.request.url, a.targetFrame?.isMainFrame != false, u.host?.hasSuffix("wolsegak.com") == true, u.path == "/" || u.path.isEmpty,
               let q = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems, q.contains(where: { $0.name == "from" }), q.contains(where: { $0.name == "s" }) {
                NotificationCenter.default.post(name: .wsgJudge, object: nil, userInfo: ["url": u])
                decisionHandler(.cancel); return
            }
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

/// 웹 페이지 한 장을 앱 화면으로 (청년 도우미·가이드·리뷰 등)
struct WebScreen: View {
    let title: String
    let path: String
    var body: some View {
        WebPage(url: URL(string: "https://www.wolsegak.com" + path)!)
            .background(Theme.bg)
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
    }
}

/// 이웃 탭: 동네 리뷰·방 넘겨요를 위쪽 버튼으로 바로 바꿔 본다
struct NeighborsView: View {
    @State private var tab = 0
    var body: some View {
        NavigationStack {
            VStack(spacing: 8) {
                Picker("이웃", selection: $tab) { Text("💬 동네 리뷰").tag(0); Text("🔑 방 넘겨요").tag(1) }
                    .pickerStyle(.segmented).padding(.horizontal, 20)
                WebPage(url: URL(string: tab == 0 ? "https://www.wolsegak.com/review/" : "https://www.wolsegak.com/rooms/")!).id(tab)
            }
            .padding(.top, 8)
            .background(Theme.bg)
            .navigationTitle("이웃")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
}

/// 계약·자취 가이드 목록 (사이트 /guide/의 글들)
struct GuideListView: View {
    private let guides: [(String, String)] = [
        ("lease", "전월세 계약 가이드"), ("first-month-cost", "자취 첫 달 비용 총정리"),
        ("brokerage-fee", "원룸 중개수수료 계산법"), ("maintenance-fee", "관리비 포함 항목 확인법"),
        ("deposit", "전월세 보증보험 · 126% 계산기"), ("deposit-conversion", "전월세 전환 계산법"),
        ("dorm-rejected", "기숙사 떨어지면 어디서 살까"), ("how-to-judge", "이 월세 비싼 걸까: 판정 보는 법"),
        ("seoul-ranking", "서울 대학가 원룸 월세 순위"), ("types", "집 종류 구분 안내"), ("how", "월세각 사용법"),
    ]
    var body: some View {
        List(guides, id: \.0) { g in
            NavigationLink { WebScreen(title: g.1, path: "/guide/\(g.0)/") } label: { Text(g.1) }
        }
        .scrollContentBackground(.hidden)
        .background(Theme.bg)
        .navigationTitle("계약·자취 가이드")
    }
}

extension Notification.Name { static let wsgJudge = Notification.Name("wsgJudge") }
