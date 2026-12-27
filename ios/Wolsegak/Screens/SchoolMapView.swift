import SwiftUI

/// 지도 탭: 웹과 같은 자세한 지도(/?appmap=1)를 그대로 보여 준다. 「내 위치」는 웹이 물으면 시스템 위치 권한 창이 뜬다.
struct SchoolMapView: View {
    var body: some View {
        WebPage(url: URL(string: "https://www.wolsegak.com/?appmap=1")!)
            .ignoresSafeArea(edges: .bottom)
            .background(Theme.bg)
    }
}
