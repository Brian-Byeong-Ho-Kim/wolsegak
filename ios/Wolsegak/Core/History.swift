import Foundation

struct HistoryItem: Codable, Identifiable, Hashable {
    var id = UUID()
    let date: Date
    let input: JudgeInput
    let verdict: Verdict
}

/// 최근 비교와 체크리스트. 이 폰에만 저장한다.
@MainActor
final class LocalStore: ObservableObject {
    @Published private(set) var history: [HistoryItem] = []
    @Published private(set) var checked: Set<String> = []
    private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        if let d = defaults.data(forKey: "history"), let v = try? JSONDecoder().decode([HistoryItem].self, from: d) { history = v }
        checked = Set(defaults.stringArray(forKey: "checked") ?? [])
    }

    func add(_ r: JudgeResult) {
        history.removeAll { $0.input == r.input }
        history.insert(HistoryItem(date: .now, input: r.input, verdict: r.verdict), at: 0)
        history = Array(history.prefix(20))
        save()
    }

    func remove(_ item: HistoryItem) { history.removeAll { $0.id == item.id }; save() }
    func clearHistory() { history = []; save() }

    func toggle(_ id: String) {
        if checked.contains(id) { checked.remove(id) } else { checked.insert(id) }
        defaults.set(Array(checked), forKey: "checked")
    }

    private func save() { if let d = try? JSONEncoder().encode(history) { defaults.set(d, forKey: "history") } }
}
