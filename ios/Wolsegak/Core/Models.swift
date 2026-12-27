import Foundation

/// data/index.json
struct SiteIndex: Decodable {
    let updated: String
    let from: String
    let to: String
    let sgg: [Sgg]
    let univ: [Univ]

    /// "2026.01~2026.12"
    var period: String { "\(from.prefix(4)).\(from.suffix(2))~\(to.prefix(4)).\(to.suffix(2))" }
}

struct Sgg: Decodable, Hashable, Identifiable {
    let code: String
    let name: String
    let m1: Double?      // 원룸 중간 월세(만원)
    let c1: Int?         // 그 거래 수
    let d: [String]?
    var id: String { code }
    var dongs: [String] { d ?? [] }
}

struct Univ: Decodable, Hashable, Identifiable {
    let name: String
    let campus: String
    let sgg: String
    let a: [String]?
    var id: String { name + "|" + campus }
    var label: String { campus == "본교" || name.contains("(") ? name : "\(name) (\(campus))" }
    var short: String { name.replacingOccurrences(of: "대학교", with: "대") }
}

struct StationFile: Decodable { let list: [Station] }

struct Station: Decodable, Hashable, Identifiable {
    let n: String
    let lat: Double
    let lng: Double
    let lines: [String]
    let sgg: String
    let region: String
    let slug: String
    var id: String { slug }
}

/// data/sgg/{code}.json — rows: [type, dong, area, deposit, rent, floor, built, yymmdd, contract]
struct SggFile: Decodable {
    let code: String
    let name: String
    let dongs: [String]
    let rows: [[Double?]]
}

struct Deal: Hashable {
    let type: Int        // 0 단독·다가구, 1 연립·다세대, 2 오피스텔, 3 아파트
    let dong: String
    let area: Double
    let deposit: Double
    let rent: Double
    let floor: Int?
    let built: Int?      // 준공연도
    let date: Int        // yymmdd
    let contract: Int    // 2 = 갱신

    static let typeNames = ["단독·다가구", "연립·다세대", "오피스텔", "아파트"]
    var typeName: String { Deal.typeNames.indices.contains(type) ? Deal.typeNames[type] : "기타" }
    var month: Int { date / 100 }
    /// 건물 연식: "12년(2014)", 올해 준공이면 "신축(2026)"
    var age: String? {
        built.map { y in
            let n = Calendar(identifier: .gregorian).component(.year, from: Date()) - y
            return (n <= 0 ? "신축" : "\(n)년") + "(\(y))"
        }
    }
    var pyeong: Int { Int((area / 3.3058).rounded()) }
}

extension SggFile {
    var deals: [Deal] {
        rows.compactMap { r in
            guard r.count >= 8, let t = r[0], let di = r[1], let area = r[2], let dep = r[3], let rent = r[4], let date = r[7],
                  dongs.indices.contains(Int(di)) else { return nil }
            let contract = r.count > 8 ? (r[8] ?? 0) : 0
            return Deal(type: Int(t), dong: dongs[Int(di)], area: area, deposit: dep, rent: rent,
                        floor: r[5].map { Int($0) }, built: r[6].map { Int($0) }.flatMap { $0 > 0 ? $0 : nil }, date: Int(date), contract: Int(contract))
        }
    }
}
