import SwiftUI
import Charts

struct PricesView: View {
    enum Kind: String, CaseIterable { case school = "학교별", area = "동네별", station = "역 주변" }
    struct Row: Identifiable {
        let place: Place
        let rent: Double
        var id: String { place.id }
    }

    @State private var kind = Kind.school
    @State private var region = "서울"
    @State private var query = ""
    @State private var rows: [Kind: [(sido: String, row: Row)]] = [:]
    @State private var regions: [String] = []
    @State private var failed = false
    @State private var sggs: [Sgg] = []
    @EnvironmentObject private var router: Router

    /// 검색어에 맞는 동 (예: 신림 → 관악구 신림동). 학교·동네 탭 모두에서 보여 준다.
    private var dongHits: [Place] {
        let q = PlaceSearch.norm(query).replacingOccurrences(of: "동", with: "", options: .anchored.union(.backwards))
        guard !q.isEmpty, kind != .station else { return [] }
        var out: [(Place, Bool, Int)] = []
        for g in sggs {
            let gu = Fmt.shortSgg(g.name)
            for d in g.dongs where PlaceSearch.norm(d).contains(q) {
                let web: String? = g.code.hasPrefix("11") ? "/dong/서울-\(gu)-\(d)/" : nil
                out.append((Place(label: d, detail: g.name, sgg: g.code, dong: d, web: web), d.hasPrefix(q), g.c1 ?? 0))
            }
        }
        return out.sorted { $0.1 != $1.1 ? $0.1 : $0.2 > $1.2 }.prefix(40).map(\.0)
    }

    private var shown: [Row] {
        let all = rows[kind] ?? []
        let q = PlaceSearch.norm(query)
        if !q.isEmpty { return all.filter { PlaceSearch.norm($0.row.place.label + $0.row.place.detail).contains(q) || PlaceSearch.autoAlias($0.row.place.label).contains { PlaceSearch.norm($0).contains(q) } }.map(\.row) }
        return all.filter { region == "전체" || $0.sido == region }.map(\.row)
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 10) {
                kindTabs
                if kind == .station {
                    // 역 주변은 웹의 역 시세 페이지(노선도·거리별 시세)를 그대로 보여 준다
                    WebPage(url: URL(string: "https://www.wolsegak.com/station/")!)
                } else {
                    if query.isEmpty { regionChips }
                    list
                }
            }
            .padding(.top, 8)
            .background(Theme.bg)
            .navigationTitle("시세 둘러보기").homeButton()
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "학교·동 이름 검색 (예: 신림동)")
            .navigationDestination(for: Place.self) { PriceWebDetail(place: $0) }
        }
        .task { await load() }
    }

    /// 시세 종류 고르기: 크게, 아이콘과 함께 (🎓 학교별 · 🏘 동네별 · 🚇 역 주변)
    private var kindTabs: some View {
        HStack(spacing: 8) {
            ForEach(Kind.allCases, id: \.self) { k in
                let on = kind == k
                Button { kind = k } label: {
                    VStack(spacing: 2) {
                        Text(k == .school ? "🎓" : k == .area ? "🏘" : "🚇").font(.title2)
                        Text(k.rawValue).font(.subheadline.bold())
                    }
                    .frame(maxWidth: .infinity, minHeight: 64)
                    .foregroundStyle(on ? .white : Theme.ink)
                    .background(on ? Theme.ink : .white, in: RoundedRectangle(cornerRadius: 16))
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(.horizontal, 20)
    }

    private var regionChips: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                ForEach(regions, id: \.self) { r in
                    Button(r) { region = r }
                        .font(.subheadline.bold())
                        .padding(.horizontal, 14).frame(minHeight: 40)
                        .foregroundStyle(region == r ? .white : Theme.ink)
                        .background(region == r ? Theme.ink : .white, in: Capsule())
                        .accessibilityAddTraits(region == r ? .isSelected : [])
                }
            }
            .padding(.horizontal, 20)
        }
    }

    @ViewBuilder private var list: some View {
        if failed {
            LoadFailed { Task { await load() } }
            Spacer()
        } else if rows.isEmpty {
            ProgressView().frame(maxHeight: .infinity)
        } else if shown.isEmpty && dongHits.isEmpty {
            Text("찾는 곳이 없어요").foregroundStyle(Theme.sub).frame(maxHeight: .infinity)
        } else {
            let top = shown.map(\.rent).max() ?? 1
            List {
                if !dongHits.isEmpty {
                    Section("동") {
                        ForEach(dongHits) { p in
                            HStack {
                                Button { router.showOnMap(addr: "\(p.detail) \(p.label)", kw: p.label) } label: {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(p.label).font(.body.bold())
                                        Text(p.detail + " · 누르면 지도로").font(.footnote).foregroundStyle(Theme.sub)
                                    }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 4)
                                }.buttonStyle(.plain)
                                Image(systemName: "map").foregroundStyle(Theme.brandInk)
                                NavigationLink(value: p) { Text("시세").font(.subheadline.bold()).foregroundStyle(Theme.sub) }.fixedSize()
                            }
                        }
                    }
                }
                if !shown.isEmpty { Section {
                    ForEach(Array(shown.enumerated()), id: \.element.id) { i, r in
                        NavigationLink(value: r.place) { rowView(i + 1, r, top) }
                    }
                } footer: {
                    Text(kind == .station ? "역이 있는 시·군·구의 원룸 중간 월세예요." : "원룸(7평 이하) 신규 계약의 중간 월세 · 최근 12개월 · 국토교통부 실거래")
                } }
            }
            .scrollContentBackground(.hidden)
        }
    }

    private func rowView(_ rank: Int, _ r: Row, _ top: Double) -> some View {
        HStack(spacing: 12) {
            Text("\(rank)").font(.subheadline.weight(.black)).foregroundStyle(rank <= 3 ? Theme.brandInk : Theme.sub).frame(minWidth: 26)
            VStack(alignment: .leading, spacing: 4) {
                Text(r.place.label).font(.body.bold())
                if !r.place.detail.isEmpty { Text(r.place.detail).font(.footnote).foregroundStyle(Theme.sub) }
                ProgressView(value: r.rent, total: top).tint(Theme.brand).accessibilityHidden(true)
            }
            VStack(alignment: .trailing) {
                Text("\(Fmt.n(r.rent))만").font(.headline.weight(.black))
                Text("중간 월세").font(.caption).foregroundStyle(Theme.sub)
            }
        }
        .padding(.vertical, 4)
    }

    private func load() async {
        failed = false
        guard rows.isEmpty else { return }
        do {
            let index = try await SiteData.shared.loadIndex()
            let rents = try await SiteData.shared.univRents()
            let stations = try await SiteData.shared.stations()
            let byCode = Dictionary(index.sgg.map { ($0.code, $0) }, uniquingKeysWith: { a, _ in a })
            let sido: (String) -> String = { code in
                byCode[code].map { Fmt.sido($0.name.split(separator: " ").first.map(String.init) ?? "") } ?? ""
            }
            let desc: ((sido: String, row: Row), (sido: String, row: Row)) -> Bool = {
                $0.row.rent != $1.row.rent ? $0.row.rent > $1.row.rent : $0.row.place.label < $1.row.place.label
            }
            let school = index.univ.compactMap { u -> (sido: String, row: Row)? in
                rents[u.id].map { (sido(u.sgg), Row(place: PlaceSearch.place(u, index), rent: $0)) }
            }.sorted(by: desc)
            let area = index.sgg.compactMap { s -> (sido: String, row: Row)? in
                guard let m = s.m1, (s.c1 ?? 0) >= 15 else { return nil }
                return (sido(s.code), Row(place: Place(label: Fmt.shortSgg(s.name), detail: "", sgg: s.code), rent: m))
            }.sorted(by: desc)
            let station = stations.compactMap { s -> (sido: String, row: Row)? in
                guard let g = byCode[s.sgg], let m = g.m1, (g.c1 ?? 0) >= 15 else { return nil }
                return (sido(s.sgg), Row(place: PlaceSearch.place(s), rent: m))
            }.sorted(by: desc)
            let big = ["서울", "경기", "인천", "부산"]
            let rest = Set(index.sgg.map { sido($0.code) }).subtracting(big).sorted()
            regions = big + rest + ["전체"]
            sggs = index.sgg
            rows = [.school: school, .area: area, .station: station]
        } catch { failed = true }
    }
}

struct PriceDetailView: View {
    let place: Place
    @EnvironmentObject private var router: Router
    @State private var summary: AreaSummary?
    @State private var areaName = ""
    @State private var period = ""
    @State private var failed = false

    var body: some View {
        ScrollView {
            VStack(spacing: 12) {
                if let s = summary {
                    head(s)
                    kinds(s)
                    if !s.dongs.isEmpty { dongs(s) }
                    Text("\(areaName) 전체 기준 · 아파트 제외 · 신규 계약 · 보증금 2천만원 이하 · 국토교통부 전월세 실거래 \(period)")
                        .font(.caption).foregroundStyle(Theme.sub).frame(maxWidth: .infinity, alignment: .leading)
                } else if failed {
                    LoadFailed { Task { await load() } }
                } else {
                    ProgressView("실거래를 불러오는 중이에요").padding(.top, 80)
                }
            }
            .padding(20)
        }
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
        .task { await load() }
    }

    private func head(_ s: AreaSummary) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("원룸 중간 월세 · \(areaName)").font(.footnote).foregroundStyle(Theme.sub)
            if let m = s.median {
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text(Fmt.n(m)).font(.system(.largeTitle, weight: .black))
                    Text("만원").font(.headline)
                    Spacer()
                    Text("\(Fmt.n(s.count))건").font(.footnote).foregroundStyle(Theme.sub)
                }
                Text("절반이 \(Fmt.n(s.low))~\(Fmt.n(s.high))만원 사이예요").font(.subheadline)
            } else {
                Text("거래가 적어 중간값을 내지 않았어요 (\(s.count)건)").font(.headline)
            }
            if s.trend.count >= 3 {
                let values = s.trend.map(\.median)
                Chart(s.trend) { p in
                    LineMark(x: .value("월", label(p.month)), y: .value("만원", p.median)).foregroundStyle(Theme.brand)
                    PointMark(x: .value("월", label(p.month)), y: .value("만원", p.median)).foregroundStyle(Theme.brand)
                }
                .chartYScale(domain: max(0, values.min()! - 5)...(values.max()! + 5))
                .frame(height: 150)
                .accessibilityLabel("월별 중간 월세")
            }
        }
        .card(18)
    }

    private func label(_ m: Int) -> String { "\(m % 100)월" }

    private func kinds(_ s: AreaSummary) -> some View {
        HStack(spacing: 8) {
            kind("원룸 주택", s.house)
            kind("원룸 오피스텔", s.officetel)
            kind("7~11평", s.twoRoom)
        }
        .fixedSize(horizontal: false, vertical: true)
    }

    private func kind(_ name: String, _ v: Double?) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(name).font(.caption).foregroundStyle(Theme.sub)
            Text(v.map { "\(Fmt.n($0))만" } ?? "-").font(.headline.weight(.black))
        }
        .frame(maxHeight: .infinity, alignment: .top)
        .card(12)
    }

    private func dongs(_ s: AreaSummary) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("동네별 (싼 순)").font(.headline).padding(.bottom, 8)
            ForEach(s.dongs.prefix(12)) { d in
                Divider()
                HStack {
                    Text(d.dong)
                    Text("\(Fmt.n(d.count))건").font(.caption).foregroundStyle(Theme.sub)
                    Spacer()
                    Text("\(Fmt.n(d.median))만원").bold()
                }
                .font(.subheadline).padding(.vertical, 11)
            }
        }
        .card()
    }

    private func load() async {
        failed = false
        do {
            let index = try await SiteData.shared.loadIndex()
            areaName = index.sgg.first { $0.code == place.sgg }.map { Fmt.shortSgg($0.name) } ?? ""
            period = index.period
            let deals = try await SiteData.shared.deals(place.sgg)
            summary = await Task.detached { AreaSummary(deals: deals) }.value
        } catch { failed = true }
    }
}
