import SwiftUI

enum AppTab: String { case compare, prices, map, neighbors, my }

@MainActor
final class Router: ObservableObject {
    @Published var tab: AppTab = .compare
    @Published var startPlace: Place?     // 시세·지도에서 「이 근처 방 비교하기」

    func compare(_ place: Place) { startPlace = place; tab = .compare }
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
            CompareView().tabItem { Label("비교", systemImage: "bubble.left") }.tag(AppTab.compare)
            PricesView().tabItem { Label("시세", systemImage: "chart.bar") }.tag(AppTab.prices)
            SchoolMapView().tabItem { Label("지도", systemImage: "map") }.tag(AppTab.map)
            NeighborsView().tabItem { Label("이웃", systemImage: "person.2") }.tag(AppTab.neighbors)
            MyView().tabItem { Label("MY", systemImage: "person") }.tag(AppTab.my)
        }
        .onAppear {
            // 화면 캡처용: -tab prices
            if let t = UserDefaults.standard.string(forKey: "tab"), let tab = AppTab(rawValue: t) { router.tab = tab }
        }
    }
}
