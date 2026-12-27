import Foundation

struct Place: Hashable, Identifiable {
    let label: String
    let detail: String
    let sgg: String
    var dong: String?
    var web: String? = nil   // 웹 상세 페이지 경로 (/u/학교/, /station/역/)
    var id: String { label + "|" + sgg + "|" + (dong ?? "") }
}

/// 사이트 시작 화면(/start/)과 같은 순서: 역 → 학교 → 구·동
enum PlaceSearch {
    static func norm(_ s: String) -> String {
        s.filter { !$0.isWhitespace && $0 != "(" && $0 != ")" }
            .replacingOccurrences(of: "대학교", with: "대")
            .replacingOccurrences(of: "대학", with: "대")
            .lowercased()
    }

    static func find(_ raw: String, index: SiteIndex, stations: [Station]) -> [Place] {
        let text = clean(raw)
        guard text.count >= 2 else { return [] }

        if text.hasSuffix("역") {
            let key = text.filter { !$0.isWhitespace }
            var hits = stations.filter { $0.n == key }
            if hits.isEmpty { hits = stations.filter { $0.n.hasPrefix(String(key.dropLast())) } }
            if !hits.isEmpty { return hits.prefix(6).map(place) }
        }

        let v = norm(text)
        let names: (Univ) -> [String] = { [norm($0.name)] + ($0.a ?? []).map(norm) }
        let same = index.univ.filter { names($0).contains(v) }
        if !same.isEmpty { return same.prefix(6).map { place($0, index) } }
        let prefix = index.univ.filter { norm($0.name).hasPrefix(v) }
        let partial = index.univ.filter { u in !prefix.contains(u) && names(u).contains { $0.contains(v) } }
        if !(prefix + partial).isEmpty { return (prefix + partial).prefix(6).map { place($0, index) } }

        var dong: String?
        var region: [String] = []
        for t in text.split(separator: " ").map(String.init) {
            if t.count >= 2, let last = t.last, "동가읍면리".contains(last) { dong = t } else { region.append(norm(t)) }
        }
        return index.sgg.filter { g in
            region.allSatisfy { norm(g.name).contains($0) || norm(Fmt.shortSgg(g.name)).contains($0) }
                && (dong == nil || g.dongs.contains(dong!))
        }.prefix(6).map {
            let name = Fmt.shortSgg($0.name)
            return Place(label: dong.map { "\(name) \($0)" } ?? name, detail: "", sgg: $0.code, dong: dong)
        }
    }

    /// "성균관대 근처요" → "성균관대"
    static func clean(_ raw: String) -> String {
        var t = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        for tail in ["이에요", "예요", "이요", "요", "근처", "주변", "앞", "쪽"] where t.count > tail.count + 1 && t.hasSuffix(tail) {
            t = String(t.dropLast(tail.count)).trimmingCharacters(in: .whitespaces)
        }
        return t
    }

    static func place(_ s: Station) -> Place { Place(label: s.n, detail: s.region, sgg: s.sgg, web: "/station/\(s.n)/") }
    static func place(_ u: Univ, _ index: SiteIndex) -> Place {
        Place(label: u.label, detail: index.sgg.first { $0.code == u.sgg }.map { Fmt.shortSgg($0.name) } ?? "", sgg: u.sgg, web: "/u/\(u.name)/")
    }
}
