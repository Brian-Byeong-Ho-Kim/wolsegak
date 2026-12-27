import SwiftUI

/// 지도 탭: 웹과 같은 자세한 지도(/?appmap=1)를 그대로 보여 준다. 「내 위치」는 웹이 물으면 시스템 위치 권한 창이 뜬다.
// 아래 탭 메뉴와 겹치지 않도록 화면의 안전 영역 안에만 그린다
struct SchoolMapView: View {
    @EnvironmentObject private var router: Router
    var body: some View {
        WebPage(url: router.mapURL)
            .background(Theme.bg)
    }
}
