import SwiftUI
import MapKit

struct SchoolMapView: View {
    struct Pin: Identifiable {
        let place: Place
        let short: String
        let rent: Double
        let at: CLLocationCoordinate2D
        var id: String { place.id }
    }

    @State private var pins: [Pin] = []
    @State private var visible: [Pin] = []
    @State private var picked: Place?
    @State private var failed = false
    @State private var camera = MapCameraPosition.region(MKCoordinateRegion(
        center: CLLocationCoordinate2D(latitude: 37.565, longitude: 126.99),
        span: MKCoordinateSpan(latitudeDelta: 0.16, longitudeDelta: 0.16)))
    @State private var region: MKCoordinateRegion?

    var body: some View {
        NavigationStack {
            Map(position: $camera) {
                ForEach(visible) { p in
                    Annotation(p.short, coordinate: p.at) {
                        Button { picked = p.place } label: {
                            Text("\(Fmt.n(p.rent))만").font(.footnote.weight(.heavy)).foregroundStyle(.white)
                                .padding(.horizontal, 10).padding(.vertical, 7)
                                .background(Theme.brandDeep, in: Capsule())
                                .overlay(Capsule().stroke(.white, lineWidth: 2))
                                .frame(minWidth: 44, minHeight: 44)
                        }
                        .accessibilityLabel("\(p.short) 중간 월세 \(Fmt.n(p.rent))만원")
                    }
                }
            }
            .onMapCameraChange(frequency: .onEnd) { region = $0.region; update() }
            .overlay(alignment: .top) {
                Text(failed ? "데이터를 불러오지 못했어요" : "학교 주변 원룸 중간 월세 · 눌러서 자세히 보기")
                    .font(.footnote.bold()).padding(.horizontal, 14).padding(.vertical, 9)
                    .background(.white, in: Capsule()).shadow(color: .black.opacity(0.1), radius: 4)
                    .padding(.top, 8)
            }
            .navigationTitle("지도")
            .navigationBarTitleDisplayMode(.inline)
            .navigationDestination(item: $picked) { PriceDetailView(place: $0) }
        }
        .task { await load() }
    }

    /// 화면 안에 있는 학교만, 겹치지 않게 최대 40곳
    private func update() {
        guard let r = region else { visible = Array(pins.prefix(40)); return }
        let dLat = r.span.latitudeDelta, dLng = r.span.longitudeDelta
        var kept: [Pin] = []
        for p in pins where abs(p.at.latitude - r.center.latitude) < dLat / 2 && abs(p.at.longitude - r.center.longitude) < dLng / 2 {
            let clash = kept.contains { abs($0.at.latitude - p.at.latitude) < dLat / 14 && abs($0.at.longitude - p.at.longitude) < dLng / 6 }
            if !clash { kept.append(p) }
            if kept.count == 40 { break }
        }
        visible = kept
    }

    private func load() async {
        guard pins.isEmpty else { return }
        failed = false
        do {
            let index = try await SiteData.shared.loadIndex()
            let rents = try await SiteData.shared.univRents()
            let coords = try await SiteData.shared.univCoordinates()
            pins = index.univ.compactMap { u in
                guard let m = rents[u.id], let c = coords[u.id], c.count == 2 else { return nil }
                return Pin(place: PlaceSearch.place(u, index), short: u.short, rent: m, at: .init(latitude: c[0], longitude: c[1]))
            }
            update()
        } catch { failed = true }
    }
}
