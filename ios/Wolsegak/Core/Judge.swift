import Foundation

/// 사이트(public/index.html의 run())와 같은 계산. 사이트 식을 바꾸면 여기와 테스트 데이터도 함께 바꾼다.
struct JudgeInput: Codable, Hashable {
    var place: String          // 화면에 보일 이름
    var sgg: String
    var dong: String?
    var jeonse = false
    var deposit: Double = 0
    var rent: Double = 0
    var area: Double?          // ㎡, 모르면 nil(원룸형 23㎡ 이하)
    var fee: Double?
}

enum Verdict: String, Codable {
    case good, ok, warn, bad, bait, feeTrick, none

    var badge: String {
        switch self {
        case .good: return "싼 편"
        case .ok: return "적정"
        case .warn: return "조금 비쌈"
        case .bad: return "비쌈"
        case .bait: return "미끼매물 주의"
        case .feeTrick: return "관리비 확인"
        case .none: return "판정 보류"
        }
    }

    var title: String {
        switch self {
        case .good: return "싼 편이에요"
        case .ok: return "적정한 편이에요"
        case .warn: return "조금 비싼 편이에요"
        case .bad: return "비싼 편이에요"
        case .bait: return "시세보다 너무 싸요"
        case .feeTrick: return "월세만 싸 보이는 구조예요"
        case .none: return "비교할 거래가 부족해요"
        }
    }
}

struct JudgeResult: Hashable, Identifiable {
    let id = UUID()            // 값에 NaN이 있을 수 있어 같은지는 id로만 본다
    let input: JudgeInput
    let verdict: Verdict
    let count: Int
    let percentile: Double     // 0(가장 쌈)~1(가장 비쌈)
    let low: Double            // 25% — 월세는 내 보증금 기준 월세, 전세는 보증금
    let mid: Double
    let high: Double           // 75%
    let band: ClosedRange<Double>?
    let dongFallback: Bool
    let recent: [Deal]

    var monthlyTotal: Double { input.rent + (input.fee ?? 0) }
    var asJeonse: Double { input.deposit + input.rent * 12 / Judge.rate }

    static func == (a: JudgeResult, b: JudgeResult) -> Bool { a.id == b.id }
    func hash(into h: inout Hasher) { h.combine(id) }
}

enum Judge {
    static let rate = 0.06     // 보증금 ↔ 월세 전환율(연)

    static func quantile(_ values: [Double], _ p: Double) -> Double {
        guard !values.isEmpty else { return .nan }
        let s = values.sorted()
        let i = Double(s.count - 1) * p
        let lo = Int(i.rounded(.down)), hi = Int(i.rounded(.up))
        return s[lo] + (s[hi] - s[lo]) * (i - Double(lo))
    }

    static func run(_ input: JudgeInput, deals: [Deal]) -> JudgeResult {
        let wolse = !input.jeonse
        let inArea: (Double) -> Bool = {
            if let my = input.area, my > 0 { return $0 > my * 0.75 && $0 <= my * 1.25 }
            return $0 > 0 && $0 <= 23
        }
        // 아파트 제외, 신규 계약만
        let pool = deals.filter { $0.type != 3 && $0.type >= 0 && $0.contract != 2 && inArea($0.area) && (wolse ? $0.rent > 0 : $0.rent == 0) }
        var selected = pool
        var fallback = false
        if let dong = input.dong {
            selected = pool.filter { $0.dong == dong }
            if selected.count < 15 && pool.count >= 15 { selected = pool; fallback = true }
        }

        let dep = input.deposit
        var band: ClosedRange<Double>?
        if wolse {
            let first = max(0, min(dep * 0.5, dep - 300))...max(dep * 2, dep + 300)
            let second = dep <= 1000 ? 0...max(2000, dep * 2) : (dep * 0.5)...(dep * 2)
            for b in [first, second] {
                let near = selected.filter { b.contains($0.deposit) }
                if near.count >= 30 { selected = near; band = b; break }
            }
        }

        let midArea = quantile(selected.map(\.area), 0.5)
        let area = (input.area ?? 0) > 0 ? input.area! : midArea
        let values = selected.map { wolse ? $0.rent + $0.deposit * rate / 12 : $0.deposit / $0.area }
        let mine = wolse ? input.rent + dep * rate / 12 : dep / area
        let n = values.count
        let below = values.filter { $0 < mine }.count
        let equal = values.filter { $0 == mine }.count
        let pct = n > 0 ? (Double(below) + Double(equal) / 2) / Double(n) : .nan

        var verdict = Verdict.none
        if n >= 8 {
            verdict = pct < 0.25 ? .good : pct < 0.6 ? .ok : pct < 0.8 ? .warn : .bad
            if n >= 20 && pct < 0.05 {
                verdict = .bait
                if wolse, let fee = input.fee, fee > 0,
                   Double(values.filter { $0 < mine + fee }.count) / Double(n) >= 0.05 { verdict = .feeTrick }
            }
        }
        let back: (Double) -> Double = { wolse ? $0 - dep * rate / 12 : $0 * area }
        return JudgeResult(
            input: input, verdict: verdict, count: n, percentile: pct,
            low: back(quantile(values, 0.25)), mid: back(quantile(values, 0.5)), high: back(quantile(values, 0.75)),
            band: band, dongFallback: fallback,
            recent: Array(selected.sorted { $0.date > $1.date }.prefix(25)))
    }
}

/// 한 시·군·구(또는 동)의 원룸 시세 요약. 사이트 학교 페이지와 같은 기준:
/// 아파트 제외, 전용 23㎡ 이하, 보증금 2천만원 이하, 신규 계약.
struct AreaSummary: Hashable {
    struct Point: Hashable, Identifiable { let month: Int; let median: Double; let count: Int; var id: Int { month } }
    struct DongRow: Hashable, Identifiable { let dong: String; let median: Double; let count: Int; var id: String { dong } }
    let median: Double?
    let low: Double
    let high: Double
    let count: Int
    let trend: [Point]
    let dongs: [DongRow]
    let officetel: Double?
    let house: Double?
    let twoRoom: Double?

    init(deals: [Deal]) {
        let rentals = deals.filter { $0.type != 3 && $0.rent > 0 && $0.deposit <= 2000 && $0.contract != 2 }
        let one = rentals.filter { $0.area <= 23 }
        func mid(_ d: [Deal]) -> Double? { d.count >= 15 ? Judge.quantile(d.map(\.rent), 0.5) : nil }
        median = mid(one)
        low = Judge.quantile(one.map(\.rent), 0.25)
        high = Judge.quantile(one.map(\.rent), 0.75)
        count = one.count
        trend = Dictionary(grouping: one, by: \.month)
            .filter { $0.value.count >= 5 }
            .map { Point(month: $0.key, median: Judge.quantile($0.value.map(\.rent), 0.5), count: $0.value.count) }
            .sorted { $0.month < $1.month }
        dongs = Dictionary(grouping: one, by: \.dong)
            .filter { $0.value.count >= 15 }
            .map { DongRow(dong: $0.key, median: Judge.quantile($0.value.map(\.rent), 0.5), count: $0.value.count) }
            .sorted { ($0.median, $0.dong) < ($1.median, $1.dong) }
        officetel = mid(one.filter { $0.type == 2 })
        house = mid(one.filter { $0.type != 2 })
        twoRoom = mid(rentals.filter { $0.area > 23 && $0.area <= 36 })
    }
}
