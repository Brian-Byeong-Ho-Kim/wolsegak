import SwiftUI
import WebKit
import AuthenticationServices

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
    func updateUIView(_ w: WKWebView, context: Context) {
        // 지도에서 볼 곳이 바뀌면(주소가 바뀌면) 새로 연다
        if context.coordinator.loaded != url { context.coordinator.loaded = url; if w.url != nil { w.load(URLRequest(url: url)) } }
    }

    final class Coord: NSObject, WKNavigationDelegate, WKUIDelegate {
        let onMissing: (() -> Void)?
        init(_ m: (() -> Void)?) { onMissing = m }
        weak var spin: UIActivityIndicatorView?
        var loaded: URL?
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
            if let u = a.request.url, a.navigationType == .linkActivated, let h = u.host, !h.hasSuffix("wolsegak.com"), !["kakao.com", "daum.net", "naver.com"].contains(where: { h.hasSuffix($0) }) {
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
                    .navigationTitle("\(place.label) 시세").homeButton()
                    .navigationBarTitleDisplayMode(.inline)
                    .safeAreaInset(edge: .bottom) {
                        HStack(spacing: 10) {
                            Button("이 근처 방 비교") { router.compare(place) }
                                .font(.subheadline.bold()).frame(maxWidth: .infinity, minHeight: 50)
                                .background(.white, in: RoundedRectangle(cornerRadius: 14))
                                .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Theme.line, lineWidth: 1.5))
                            Button("🗺 지도에서 매물 찾기") { router.priceToMap(place) }.buttonStyle(PrimaryButton())
                        }
                        .padding(.horizontal, 20).padding(.vertical, 10).background(Theme.bg)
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
            .navigationTitle(title).homeButton()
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
            .navigationTitle("이웃").homeButton()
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
        .navigationTitle("계약·자취 가이드").homeButton()
    }
}

extension Notification.Name { static let wsgJudge = Notification.Name("wsgJudge") }


/// 로그인: 카카오는 앱 안 웹 화면, Google은 앱 안 웹 화면 로그인을 막아서 시스템 로그인 창으로 연다
struct LoginView: View {
    @State private var webPath: String?
    @State private var error: String?
    @State private var session: ASWebAuthenticationSession?
    private let anchor = LoginAnchor()

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Image("Logo").resizable().scaledToFit().frame(width: 56, height: 56)
                .clipShape(RoundedRectangle(cornerRadius: 16)).accessibilityHidden(true)
            Text("로그인하면\n기록이 사라지지 않아요").font(.system(size: 26, weight: .black)).padding(.top, 20)
            ForEach(["비교 기록 · 관심 방 저장", "동네 리뷰 · 방 넘겨요 글쓰기", "원하는 조건의 방 알림"], id: \.self) { t in
                Label(t, systemImage: "checkmark").font(.system(size: 15)).padding(.top, 12)
            }
            Spacer()
            VStack(spacing: 10) {
                btn("카카오로 시작하기", bg: Color(red: 254/255, green: 229/255, blue: 0), fg: Color(red: 25/255, green: 22/255, blue: 0)) { webPath = "/api/auth/kakao?next=/me/" }
                btn("Google로 시작하기", bg: .white, fg: .primary, border: true) { google() }
                btn("이메일로 시작하기", bg: .white, fg: .primary, border: true) { webPath = "/me/" }
                if let error { Text(error).font(.footnote).foregroundStyle(.red) }
                Text("시작하면 이용약관과 개인정보처리방침에 동의하게 돼요").font(.caption).foregroundStyle(.secondary)
            }
        }
        .padding(24)
        .background(Theme.bg)
        .navigationTitle("로그인")
        .navigationBarTitleDisplayMode(.inline)
        .navigationDestination(item: $webPath) { p in WebScreen(title: "마이페이지", path: p) }
    }

    private func btn(_ t: String, bg: Color, fg: Color, border: Bool = false, _ act: @escaping () -> Void) -> some View {
        Button(action: act) {
            Text(t).font(.system(size: 16, weight: .bold)).foregroundStyle(fg)
                .frame(maxWidth: .infinity).frame(height: 54)
                .background(bg, in: RoundedRectangle(cornerRadius: 16))
                .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.gray.opacity(border ? 0.35 : 0)))
        }
    }

    private func google() {
        error = nil
        let s = ASWebAuthenticationSession(url: URL(string: "https://www.wolsegak.com/api/auth/google?app=1")!, callbackURLScheme: "wolsegak") { url, err in
            DispatchQueue.main.async {
                guard let url, let c = URLComponents(url: url, resolvingAgainstBaseURL: false) else {
                    if (err as? ASWebAuthenticationSessionError)?.code != .canceledLogin { error = "Google 로그인을 완료하지 못했어요" }
                    return
                }
                if let t = c.queryItems?.first(where: { $0.name == "t" })?.value {
                    webPath = "/api/auth/app?t=" + (t.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? t)
                } else {
                    error = c.queryItems?.first(where: { $0.name == "error" })?.value ?? "Google 로그인을 완료하지 못했어요"
                }
            }
        }
        s.presentationContextProvider = anchor
        session = s
        s.start()
    }
}

final class LoginAnchor: NSObject, ASWebAuthenticationPresentationContextProviding {
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first ?? ASPresentationAnchor()
    }
}
