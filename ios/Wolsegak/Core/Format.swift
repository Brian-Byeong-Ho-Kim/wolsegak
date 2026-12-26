import Foundation

enum Fmt {
    private static let num: NumberFormatter = {
        let f = NumberFormatter()
        f.numberStyle = .decimal
        f.maximumFractionDigits = 0
        f.roundingMode = .halfUp
        f.locale = Locale(identifier: "ko_KR")
        return f
    }()

    static func n(_ v: Double) -> String { v.isFinite ? (num.string(from: NSNumber(value: v)) ?? "-") : "-" }
    static func n(_ v: Int) -> String { n(Double(v)) }

    /// 만원 단위 → "1억 2,000만원"
    static func won(_ man: Double) -> String {
        guard man.isFinite else { return "-" }
        let m = Int(man.rounded())
        guard abs(m) >= 10000 else { return n(m) + "만원" }
        let rest = m % 10000
        return "\(m / 10000)억" + (rest != 0 ? " \(n(rest))만원" : "원")
    }

    /// "1억5천", "500", "1천", "5백" → 만원. 읽을 수 없으면 nil
    static func parseMoney(_ raw: String) -> Double? {
        var t = raw.filter { !$0.isWhitespace && $0 != "," && $0 != "원" }
        if t.hasSuffix("만") { t.removeLast() }
        if let v = Double(t), v >= 0, v.isFinite { return v }
        var v = 0.0
        var rest = Substring(t)
        var found = false
        for (unit, mul) in [("억", 10000.0), ("천", 1000.0), ("백", 100.0)] {
            guard let r = rest.range(of: unit) else { continue }
            let digits = rest[..<r.lowerBound].filter { $0.isASCII && ($0.isNumber || $0 == ".") }
            guard let x = Double(digits) else { continue }
            v += x * mul
            found = true
            rest = rest[r.upperBound...]
        }
        let tail = rest.filter { $0.isASCII && ($0.isNumber || $0 == ".") }
        if let x = Double(tail) { v += x; found = true }
        return found ? v : nil
    }

    /// "6평", "20㎡", "6" → ㎡. 단위가 없으면 20 이하는 평으로 본다.
    static func parseArea(_ raw: String) -> Double? {
        let t = raw.replacingOccurrences(of: " ", with: "").lowercased()
        let digits = t.drop { !($0.isASCII && $0.isNumber) }.prefix { $0.isASCII && ($0.isNumber || $0 == ".") }
        guard let v = Double(digits), v > 0 else { return nil }
        let isPyeong = t.contains("평") || (!t.contains("㎡") && !t.contains("m") && v <= 20)
        return isPyeong ? (v * 3.3058 * 10).rounded() / 10 : v
    }

    /// "서울특별시 종로구" → "서울 종로구"
    static func shortSgg(_ name: String) -> String {
        let parts = name.split(separator: " ", maxSplits: 1).map(String.init)
        guard let first = parts.first else { return name }
        let s = sido(first)
        return parts.count > 1 ? "\(s) \(parts[1])" : s
    }

    static func sido(_ full: String) -> String {
        let map = ["전남광주통합특별시": "전남광주", "세종특별자치시": "세종", "충청북도": "충북", "충청남도": "충남",
                   "경상북도": "경북", "경상남도": "경남", "제주특별자치도": "제주", "강원특별자치도": "강원", "전북특별자치도": "전북"]
        if let m = map[full] { return m }
        for suffix in ["특별시", "광역시", "도"] where full.hasSuffix(suffix) { return String(full.dropLast(suffix.count)) }
        return full
    }
}
