import SwiftUI

enum AppTab: String { case compare, prices, map, neighbors, my }

@MainActor
final class Router: ObservableObject {
    @Published var tab: AppTab = AppTab.map
    @Published var startPlace: Place?     // 시세·지도에서 「이 근처 방 비교하기」
    var startDeal: Listing.Parsed?        // 웹에서 넘어온 보증금·월세·관리비(있으면 바로 판정)

    /// 웹 「판정하기」 주소(/?s=구코드&d=동&dep=&rent=&fee=&stn=역) → 앱 비교
    func judge(from url: URL) {
        let q = Dictionary((URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []).map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { a, _ in a })
        guard let sgg = q["s"]?.split(separator: ",").first.map(String.init) else { return }
        let dong = q["d"]?.split(separator: ",").first.map(String.init)
        var deal = Listing.Parsed()
        deal.deposit = q["dep"].flatMap(Double.init); deal.rent = q["rent"].flatMap(Double.init); deal.fee = q["fee"].flatMap(Double.init)
        if q["m"] == "jeonse" { deal.jeonse = true }
        startDeal = deal
        compare(Place(label: q["stn"].map { "\($0) 주변" } ?? (dong ?? "이 지역"), detail: "", sgg: sgg, dong: (q["d"]?.contains(",") ?? false) ? nil : dong))
    }

    func compare(_ place: Place) { startPlace = place; tab = .compare }

    /// 지도 탭에 띄울 주소 (판정 결과·최근 거래·시세의 동에서 「지도에서 보기」)
    @Published var mapURL = URL(string: "https://www.wolsegak.com/?appmap=1")!
    func showOnMap(addr: String?, kw: String?) {
        var c = URLComponents(string: "https://www.wolsegak.com/")!
        c.queryItems = [URLQueryItem(name: "appmap", value: "1"), URLQueryItem(name: "go", value: addr), URLQueryItem(name: "kw", value: kw), URLQueryItem(name: "t", value: String(Int(Date().timeIntervalSince1970)))].filter { $0.value != nil }
        mapURL = c.url!; tab = .map
    }
    func showDeal(sgg: String, _ d: Deal) {
        var c = URLComponents(string: "https://www.wolsegak.com/")!
        let v = [sgg, d.dong, String(d.area), String(Int(d.deposit)), String(Int(d.rent)), String(d.date)].joined(separator: "|")
        c.queryItems = [URLQueryItem(name: "appmap", value: "1"), URLQueryItem(name: "deal", value: v), URLQueryItem(name: "t", value: String(Int(Date().timeIntervalSince1970)))]
        mapURL = c.url!; tab = .map
    }
}

@main
struct WolsegakApp: App {
    @StateObject private var store = LocalStore()
    @StateObject private var router = Router()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(store)
                .environmentObject(router)
                .tint(Theme.brandInk)
        }
    }
}

struct RootView: View {
    @EnvironmentObject private var router: Router

    var body: some View {
        TabView(selection: $router.tab) {
            SchoolMapView().tabItem { Label("지도", systemImage: "map") }.tag(AppTab.map)
            CompareView().tabItem { Label("비교", systemImage: "bubble.left") }.tag(AppTab.compare)
            PricesView().tabItem { Label("시세", systemImage: "chart.bar") }.tag(AppTab.prices)
            NeighborsView().tabItem { Label("이웃", systemImage: "person.2") }.tag(AppTab.neighbors)
            MyView().tabItem { Label("MY", systemImage: "person") }.tag(AppTab.my)
        }
        .onReceive(NotificationCenter.default.publisher(for: .wsgJudge)) { n in
            if let u = n.userInfo?["url"] as? URL { router.judge(from: u) }
        }
        .onAppear {
            // 화면 캡처용: -tab prices
            if let t = UserDefaults.standard.string(forKey: "tab"), let tab = AppTab(rawValue: t) { router.tab = tab }
        }
    }
}
