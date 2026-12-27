import Foundation

/// 매물 링크·공유 문구에서 보증금·월세·면적·관리비를 읽는다 (웹 parseListing과 같은 규칙)
enum Listing {
    struct Parsed { var jeonse = false; var deposit: Double?; var rent: Double?; var fee: Double?; var area: Double?; var text = "" }

    private static let amt = "(\\d+(?:\\.\\d+)?억\\s?(?:\\d[\\d,]*(?:천)?)?|\\d+(?:\\.\\d+)?천|\\d[\\d,]*)\\s*만?\\s*원?"

    private static func first(_ pattern: String, _ s: String) -> [String]? {
        guard let re = try? NSRegularExpression(pattern: pattern),
              let m = re.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) else { return nil }
        return (0..<m.numberOfRanges).map { i in Range(m.range(at: i), in: s).map { String(s[$0]) } ?? "" }
    }
    private static func money(_ s: String) -> Double? { Fmt.parseMoney(s.replacingOccurrences(of: " ", with: "")) }

    static func link(_ raw: String) -> String? { first("https?://\\S+", raw)?[0] }
    static func isNaver(_ url: String) -> Bool { first("(^|//)(naver\\.me|[a-z.]*land\\.naver\\.com)", url) != nil }

    static func parse(_ raw: String) -> Parsed {
        var t = raw.replacingOccurrences(of: "https?://\\S+", with: " ", options: .regularExpression)
        t = t.replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
        var r = Parsed(text: t)
        if let g = first("전세\\s*:?\\s*" + amt, t) { r.jeonse = true; r.deposit = money(g[1]) }
        if let g = first("보증금\\s*:?\\s*" + amt, t) { r.deposit = money(g[1]) }
        if let g = first("월세\\s*:?\\s*" + amt + "\\s*/\\s*" + amt, t) { r.deposit = money(g[1]); r.rent = money(g[2]) }
        else if let g = first("월세\\s*:?\\s*" + amt, t) { r.rent = money(g[1]) }
        if r.rent == nil, !r.jeonse, let g = first("(?:^|[^\\d.])" + amt + "\\s*/\\s*" + amt + "(?!\\s?(?:㎡|m²|m2|평|층))", t),
           let a = money(g[1]), let b = money(g[2]), b > 0, b < 1000 { r.deposit = a; r.rent = b }
        if let g = first("관리비\\s*:?\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(만)?\\s*원?", t), let v = Double(g[1].replacingOccurrences(of: ",", with: "")) {
            r.fee = !g[2].isEmpty ? v : v >= 1000 ? (v / 1000).rounded() / 10 : v
        }
        if first("관리비\\s*(없음|0원|포함 ?없)", t) != nil { r.fee = 0 }
        if let g = first("전용(?:면적)?\\s*:?\\s*(\\d+(?:\\.\\d+)?)", t) ?? first("(\\d+(?:\\.\\d+)?)\\s*(?:㎡|m²|m2)", t) { r.area = Double(g[1]) }
        else if let g = first("(\\d+(?:\\.\\d+)?)\\s*평", t), let p = Double(g[1]) { r.area = (p * 33.058).rounded() / 10 }
        return r
    }

    /// 서버의 링크 미리보기(제목·설명)만 읽어 온다
    static func preview(_ url: String) async throws -> String {
        var c = URLComponents(url: SiteData.site.appendingPathComponent("api/preview"), resolvingAgainstBaseURL: false)!
        c.queryItems = [URLQueryItem(name: "url", value: url)]
        let (data, _) = try await URLSession.shared.data(from: c.url!)
        let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
        if let e = o["error"] as? String { throw NSError(domain: "preview", code: 1, userInfo: [NSLocalizedDescriptionKey: e]) }
        return [o["title"] as? String, o["description"] as? String].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " ")
    }
}
