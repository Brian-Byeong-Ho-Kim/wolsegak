import Foundation

/// wolsegak.com에 공개된 실거래 데이터 파일을 읽는다.
actor SiteData {
    static let shared = SiteData()
    static let site = URL(string: "https://www.wolsegak.com")!

    private var index: SiteIndex?
    private var stationList: [Station]?
    private var univMedians: [String: Double]?
    private var univPlaces: [String: [Double]]?
    private var dealCache: [(code: String, deals: [Deal])] = []

    private func get<T: Decodable>(_ path: String, as type: T.Type) async throws -> T {
        let url = Self.site.appendingPathComponent("data").appendingPathComponent(path)
        let (data, response) = try await URLSession.shared.data(from: url)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return try JSONDecoder().decode(type, from: data)
    }

    func loadIndex() async throws -> SiteIndex {
        if let index { return index }
        let v = try await get("index.json", as: SiteIndex.self)
        index = v
        return v
    }

    func stations() async throws -> [Station] {
        if let stationList { return stationList }
        let v = try await get("stations.json", as: StationFile.self).list
        stationList = v
        return v
    }

    /// "학교|캠퍼스" → 주변 원룸 중간 월세
    func univRents() async throws -> [String: Double] {
        if let univMedians { return univMedians }
        let v = try await get("univ_m.json", as: [String: Double].self)
        univMedians = v
        return v
    }

    /// "학교|캠퍼스" → [위도, 경도]
    func univCoordinates() async throws -> [String: [Double]] {
        if let univPlaces { return univPlaces }
        let v = try await get("univ_geo.json", as: [String: [Double]].self)
        univPlaces = v
        return v
    }

    func deals(_ code: String) async throws -> [Deal] {
        if let hit = dealCache.first(where: { $0.code == code }) { return hit.deals }
        let v = try await get("sgg/\(code).json", as: SggFile.self).deals
        dealCache.append((code, v))
        if dealCache.count > 4 { dealCache.removeFirst() }   // 큰 구는 3만 건이라 최근 것만 둔다
        return v
    }
}
