import XCTest
@testable import Wolsegak

final class JudgeTests: XCTestCase {
    struct Case: Decodable {
        let dong: String?
        let jeonse: Bool
        let dep: Double, rent: Double
        let area: Double?, fee: Double?
        let verdict: String
        let n: Int
        let pct: Double?, low: Double?, mid: Double?, high: Double?
        let dongFallback: Bool
    }

    private func fixture<T: Decodable>(_ name: String, _ type: T.Type) throws -> T {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: name, withExtension: "json"))
        return try JSONDecoder().decode(type, from: Data(contentsOf: url))
    }

    /// 사이트 계산 코드로 만든 정답과 같은지 (scripts/ios-fixtures.mjs)
    func testMatchesWebsite() throws {
        let deals = try fixture("sgg", SggFile.self).deals
        let cases = try fixture("cases", [Case].self)
        XCTAssertGreaterThan(cases.count, 100)
        for c in cases {
            let r = Judge.run(JudgeInput(place: "", sgg: "11110", dong: c.dong, jeonse: c.jeonse, deposit: c.dep, rent: c.rent, area: c.area, fee: c.fee), deals: deals)
            let tag = "\(c)"
            XCTAssertEqual(r.count, c.n, tag)
            XCTAssertEqual(r.verdict.rawValue, c.verdict, tag)
            XCTAssertEqual(r.dongFallback, c.dongFallback, tag)
            for (a, b) in [(r.percentile, c.pct), (r.low, c.low), (r.mid, c.mid), (r.high, c.high)] {
                if let b { XCTAssertEqual(a, b, accuracy: 0.0001, tag) } else { XCTAssertTrue(a.isNaN, tag) }
            }
        }
    }

    func testMoney() {
        XCTAssertEqual(Fmt.parseMoney("500"), 500)
        XCTAssertEqual(Fmt.parseMoney("1천"), 1000)
        XCTAssertEqual(Fmt.parseMoney("1억5천"), 15000)
        XCTAssertEqual(Fmt.parseMoney("1,500만원"), 1500)
        XCTAssertEqual(Fmt.parseMoney("5백"), 500)
        XCTAssertEqual(Fmt.parseMoney("0"), 0)
        XCTAssertNil(Fmt.parseMoney("몰라요"))
        XCTAssertEqual(Fmt.won(12000), "1억 2,000만원")
        XCTAssertEqual(Fmt.won(500), "500만원")
    }

    func testArea() {
        XCTAssertEqual(Fmt.parseArea("6평") ?? 0, 19.8, accuracy: 0.05)
        XCTAssertEqual(Fmt.parseArea("6") ?? 0, 19.8, accuracy: 0.05)
        XCTAssertEqual(Fmt.parseArea("33㎡"), 33)
        XCTAssertNil(Fmt.parseArea("몰라요"))
    }

    func testPlaceSearch() {
        let index = SiteIndex(updated: "", from: "202601", to: "202612",
            sgg: [Sgg(code: "11110", name: "서울특별시 종로구", m1: 58, c1: 100, d: ["명륜3가", "혜화동"]),
                  Sgg(code: "11620", name: "서울특별시 관악구", m1: 48, c1: 100, d: ["신림동"])],
            univ: [Univ(name: "성균관대학교", campus: "본교", sgg: "11110", a: ["성대"]),
                   Univ(name: "서울대학교", campus: "본교", sgg: "11620", a: ["서울대"]),
                   Univ(name: "남서울대학교", campus: "본교", sgg: "44133", a: nil)])
        let st = [Station(n: "신림역", lat: 0, lng: 0, lines: ["2호선"], sgg: "11620", region: "서울 관악구", slug: "신림역")]
        func labels(_ q: String) -> [String] { PlaceSearch.find(q, index: index, stations: st).map(\.label) }
        XCTAssertEqual(labels("성균관대 근처요"), ["성균관대학교"])
        XCTAssertEqual(labels("서울대"), ["서울대학교"])
        XCTAssertEqual(labels("신림역"), ["신림역"])
        XCTAssertEqual(labels("관악구 신림동"), ["서울 관악구 신림동"])
        XCTAssertEqual(labels("없는곳"), [])
    }
}
