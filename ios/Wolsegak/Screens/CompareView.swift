import SwiftUI

@MainActor
final class CompareModel: ObservableObject {
    enum Step: Int { case place = 1, deposit, rent, size, fee, done }
    struct Message: Identifiable { let id = UUID(); let text: String; let mine: Bool }
    struct Choice: Identifiable { let id = UUID(); let label: String; var quiet = false; let action: () -> Void }

    @Published private(set) var messages: [Message] = []
    @Published private(set) var choices: [Choice] = []
    @Published private(set) var step = Step.place
    @Published private(set) var busy = false
    @Published var result: JudgeResult?
    private var input = JudgeInput(place: "", sgg: "")
    private var run = 0      // 새로 시작하면 이전 응답을 버린다
    private var pending: Listing.Parsed?   // 링크에서 읽었는데 위치만 빠진 경우

    var stepCount: Int { input.jeonse ? 3 : 5 }
    var stepNumber: Int { input.jeonse ? [1: 1, 2: 2, 4: 3][step.rawValue] ?? 3 : min(step.rawValue, 5) }
    var placeholder: String {
        switch step {
        case .place: return "학교·동네·역 또는 매물 링크"
        case .deposit: return input.jeonse ? "예: 1억5천" : "예: 500, 1천"
        case .rent: return "예: 50"
        case .size: return "평이나 ㎡ (예: 6평)"
        case .fee: return "예: 7"
        case .done: return ""
        }
    }

    init() { restart() }

    func restart() {
        run += 1
        busy = false
        result = nil
        input = JudgeInput(place: "", sgg: "")
        step = .place
        messages = []
        choices = []
        pending = nil
        bot("어느 학교나 동네, 역 근처예요?\n아래 칸에 이름을 쓰거나 직방·다방 매물 링크를 붙여 넣어 주세요.")
    }

    func start(at place: Place, deal: Listing.Parsed? = nil) {
        restart()
        if let d = deal, d.deposit != nil { pending = d; if d.jeonse { input.jeonse = true } }
        pick(place)
    }

    func send(_ raw: String) {
        let text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, !busy, step != .done else { return }
        me(text)
        if Listing.link(text) != nil || (step == .place && (text.contains("보증금") || text.contains("월세"))) { return fromLink(text) }
        switch step {
        case .place: search(text)
        case .deposit:
            guard let v = Fmt.parseMoney(text) else { return bot("숫자로 적어 주세요. 예: 500 또는 1천") }
            setDeposit(v)
        case .rent:
            guard let v = Fmt.parseMoney(text), v > 0 else { return bot("월세를 숫자로 적어 주세요. 예: 50") }
            setRent(v)
        case .size: setSize(Fmt.parseArea(text))
        case .fee:
            guard let v = Fmt.parseMoney(text) else { return bot("관리비를 숫자로 적어 주세요. 예: 7") }
            setFee(v)
        case .done: break
        }
    }

    private func bot(_ t: String) { messages.append(Message(text: t, mine: false)) }
    private func me(_ t: String) { messages.append(Message(text: t, mine: true)) }
    private func choice(_ label: String, quiet: Bool = false, _ action: @escaping () -> Void) -> Choice {
        Choice(label: label, quiet: quiet) { [weak self] in self?.me(label); action() }
    }

    private func search(_ text: String) {
        busy = true
        let id = run
        Task {
            do {
                let index = try await SiteData.shared.loadIndex()
                let stations = try await SiteData.shared.stations()
                guard id == run else { return }
                busy = false
                let hits = PlaceSearch.find(text, index: index, stations: stations)
                if hits.count == 1 { return pick(hits[0]) }
                if hits.isEmpty {
                    choices = []
                    return bot("그곳을 찾지 못했어요. 「성균관대」, 「관악구 신림동」, 「신림역」처럼 적어 주세요.")
                }
                bot("어디를 말하는 건가요?")
                choices = hits.map { p in
                    choice(p.detail.isEmpty ? p.label : "\(p.label) · \(p.detail)") { [weak self] in self?.pick(p) }
                }
            } catch {
                guard id == run else { return }
                busy = false
                bot("데이터를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 적어 주세요.")
            }
        }
    }

    private func pick(_ p: Place) {
        input.place = p.label
        input.sgg = p.sgg
        input.dong = p.dong
        bot(p.label.hasSuffix("역") ? "\(p.label)이 있는 \(p.detail) 기준으로 볼게요." : "\(p.label) 근처로 볼게요.")
        if let r = pending { pending = nil; resume(r) } else { askDeposit() }
    }

    // 매물 링크·공유 문구: 읽은 값은 채우고, 못 읽은 것만 이어서 묻는다
    private func fromLink(_ text: String) {
        busy = true
        choices = []
        let id = run
        Task {
            var body = text
            if let url = Listing.link(text) {
                if Listing.isNaver(url) {
                    busy = false
                    return bot("네이버 부동산 링크는 가격·위치를 읽을 수 없어요. 학교·동네부터 알려 주시면 하나씩 여쭤볼게요.")
                }
                bot("링크를 읽는 중이에요…")
                do { body = text.replacingOccurrences(of: url, with: " ") + " " + (try await Listing.preview(url)) } catch {
                    guard id == run else { return }
                    busy = false
                    return bot(error.localizedDescription + " 학교·동네부터 직접 알려 주세요.")
                }
            }
            let r = Listing.parse(body)
            let index = try? await SiteData.shared.loadIndex()
            guard id == run else { return }
            busy = false
            let place = index.flatMap { Self.area(in: r.text, $0) }
            var got: [String] = []
            if let p = place { got.append("📍 " + p.label) }
            if r.jeonse { input.jeonse = true; got.append("전세") }
            if let d = r.deposit { got.append("보증금 " + Fmt.won(d)) }
            if let v = r.rent { got.append("월세 \(Fmt.n(v))만원") }
            if let a = r.area { got.append("\(Fmt.n(a))㎡") }
            if let f = r.fee { got.append("관리비 \(Fmt.n(f))만원") }
            bot(got.isEmpty ? "조건을 읽지 못했어요. 하나씩 여쭤볼게요." : "읽은 내용: " + got.joined(separator: " · "))
            if let p = place {
                input.place = p.label; input.sgg = p.sgg; input.dong = p.dong
                resume(r)
            } else {
                pending = r
                step = .place
                bot("위치는 링크에 없어서요. 어느 학교나 동네, 역 근처예요?")
            }
        }
    }

    /// 링크에서 읽은 값 다음 단계부터 이어서 묻는다
    private func resume(_ r: Listing.Parsed) {
        guard let d = r.deposit else { return askDeposit() }
        if input.jeonse {
            input.deposit = d
            if let a = r.area { input.area = a; return judge() }
            return askSize()
        }
        guard let rent = r.rent else { return setDeposit(d) }
        input.deposit = d
        input.rent = rent
        if let f = r.fee { input.area = r.area; return setFee(f) }
        if let a = r.area { return setSize(a) }
        askSize()
    }

    /// 글 속 「관악구 신림동」 같은 주소 → 구·동
    private static func area(in text: String, _ index: SiteIndex) -> Place? {
        let toks = text.split(whereSeparator: { " ,()[]/".contains($0) }).map(String.init).filter { $0.count >= 2 }
        let cands = index.sgg.filter { g in toks.contains { t in g.name.split(separator: " ").contains { String($0) == t } } }
        let dong = toks.first { t in (cands.isEmpty ? index.sgg : cands).contains { $0.dongs.contains(t) } }
        guard let g = (dong.flatMap { d in (cands.isEmpty ? index.sgg : cands).first { $0.dongs.contains(d) } }) ?? cands.first else { return nil }
        let name = Fmt.shortSgg(g.name)
        return Place(label: dong.map { "\(name) \($0)" } ?? name, detail: "", sgg: g.code, dong: dong)
    }

    private func askDeposit() {
        step = .deposit
        bot(input.jeonse ? "전세 보증금은 얼마예요? (만원)" : "보증금은 얼마예요? (만원)")
        let options = input.jeonse ? ["5천", "1억", "1억5천", "2억"] : ["300", "500", "1천", "2천", "5천"]
        choices = options.map { t in choice(t) { [weak self] in self?.setDeposit(Fmt.parseMoney(t) ?? 0) } }
        if !input.jeonse {
            choices.append(choice("전세예요", quiet: true) { [weak self] in self?.input.jeonse = true; self?.askDeposit() })
        }
    }

    private func setDeposit(_ v: Double) {
        guard !input.jeonse || v > 0 else { return bot("전세 보증금을 숫자로 적어 주세요. 예: 1억5천") }
        input.deposit = v
        if input.jeonse { return askSize() }
        step = .rent
        bot("월세는 얼마예요? (만원, 관리비 빼고)")
        choices = ["30", "40", "45", "50", "60", "70"].map { t in choice(t) { [weak self] in self?.setRent(Double(t)!) } }
    }

    private func setRent(_ v: Double) { input.rent = v; askSize() }

    private func askSize() {
        step = .size
        bot("방 크기를 알아요? 모르면 원룸 기준으로 비교해요.")
        choices = [
            choice("원룸 (7평 이하)") { [weak self] in self?.setSize(nil) },
            choice("투룸 (8~12평)") { [weak self] in self?.setSize(33) },
            choice("몰라요", quiet: true) { [weak self] in self?.setSize(nil) },
        ]
    }

    private func setSize(_ v: Double?) {
        input.area = v
        if input.jeonse { return judge() }
        step = .fee
        bot("관리비는 얼마예요? (만원)\n실거래에는 관리비가 없어서 판정은 월세로 하고, 실제 부담을 따로 알려 드려요.")
        choices = ["5", "7", "10", "15"].map { t in choice(t) { [weak self] in self?.setFee(Double(t)!) } }
        choices.insert(choice("없음") { [weak self] in self?.setFee(0) }, at: 0)
        choices.append(choice("몰라요", quiet: true) { [weak self] in self?.setFee(nil) })
    }

    private func setFee(_ v: Double?) { input.fee = v; judge() }

    private func judge() {
        step = .done
        choices = []
        busy = true
        bot("실거래와 비교하고 있어요…")
        let request = input, id = run
        Task {
            do {
                let deals = try await SiteData.shared.deals(request.sgg)
                let r = await Task.detached { Judge.run(request, deals: deals) }.value
                guard id == run else { return }
                busy = false
                bot(r.verdict.title + ".")
                choices = [
                    Choice(label: "결과 다시 보기") { [weak self] in self?.result = r },
                    Choice(label: "다른 방 비교", quiet: true) { [weak self] in self?.restart() },
                ]
                result = r
            } catch {
                guard id == run else { return }
                busy = false
                bot("데이터를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.")
                choices = [Choice(label: "다시 시도") { [weak self] in self?.judge() }]
            }
        }
    }
}

struct CompareView: View {
    @StateObject private var model = CompareModel()
    @EnvironmentObject private var store: LocalStore
    @EnvironmentObject private var router: Router
    @State private var text = ""
    @FocusState private var focused: Bool

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                progress
                ScrollViewReader { proxy in
                    ScrollView {
                        VStack(alignment: .leading, spacing: 12) {
                            if model.step == .place { intro }
                            ForEach(model.messages) { bubble($0) }
                            choiceGrid
                            Color.clear.frame(height: 1).id("end")
                        }
                        .padding(.horizontal, 20).padding(.vertical, 14)
                    }
                    .scrollDismissesKeyboard(.interactively)
                    .onChange(of: model.messages.count) { withAnimation { proxy.scrollTo("end", anchor: .bottom) } }
                }
                if model.step != .done { inputBar }
            }
            .background(Theme.bg)
            .navigationTitle("월세각").homeButton()
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    HStack(spacing: 8) {
                        Image("Logo").resizable().scaledToFit().frame(width: 28, height: 28)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                            .accessibilityHidden(true)
                        Text("월세각").font(.headline.weight(.black))
                    }
                }
                ToolbarItem(placement: .topBarTrailing) {
                Button { model.restart(); text = "" } label: { Image(systemName: "arrow.counterclockwise") }
                    .accessibilityLabel("새로 시작")
                }
            }
            .navigationDestination(item: $model.result) { r in
                ResultView(result: r) { model.restart() }
            }
        }
        .onChange(of: model.result) { _, r in if let r { store.add(r) } }
        .onChange(of: router.startPlace, initial: true) { _, p in
            guard let p else { return }
            router.startPlace = nil
            model.start(at: p, deal: router.startDeal)
            router.startDeal = nil
        }
    }

    private var intro: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("이 방, 비싼 걸까?\n30초면 알려 드려요").font(.title.weight(.black))
            Text("국토부 실거래가와 비교해 적정 월세를 판정해요").font(.subheadline).foregroundStyle(Theme.sub)
        }
        .padding(.bottom, 6)
    }

    private var progress: some View {
        VStack(spacing: 6) {
            ProgressView(value: Double(model.stepNumber), total: Double(model.stepCount)).tint(Theme.brand)
            Text("\(model.stepNumber) / \(model.stepCount) 단계").font(.caption).foregroundStyle(Theme.sub)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.horizontal, 20).padding(.top, 8)
    }

    private func bubble(_ m: CompareModel.Message) -> some View {
        HStack {
            if m.mine { Spacer(minLength: 48) }
            Text(m.text).font(.body)
                .foregroundStyle(m.mine ? .white : Theme.ink)
                .padding(.horizontal, 14).padding(.vertical, 11)
                .background(m.mine ? Theme.brandDeep : .white, in: RoundedRectangle(cornerRadius: 18))
            if !m.mine { Spacer(minLength: 48) }
        }
    }

    private var choiceGrid: some View {
        let wide = model.choices.contains { $0.label.count > 6 }
        return LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: wide ? 1 : 3), spacing: 8) {
            ForEach(model.choices) { c in
                Button { focused = false; c.action() } label: {
                    Text(c.label).font(.body.weight(c.quiet ? .medium : .bold))
                        .foregroundStyle(c.quiet ? Theme.sub : Theme.ink)
                        .frame(maxWidth: .infinity, minHeight: 48)
                        .background(c.quiet ? .clear : .white, in: RoundedRectangle(cornerRadius: 14))
                        .overlay(RoundedRectangle(cornerRadius: 14)
                            .strokeBorder(Theme.line, style: StrokeStyle(lineWidth: 1.5, dash: c.quiet ? [5, 4] : [])))
                }
            }
        }
    }

    private var inputBar: some View {
        HStack(spacing: 8) {
            if model.step == .place {
                // 📋 클립보드의 직방·다방 링크를 바로 붙여 넣어 판정
                Button {
                    let t = UIPasteboard.general.string?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                    model.send(t.isEmpty ? "(복사된 링크 없음)" : t)
                } label: { Text("📋 링크").font(.subheadline.bold()).foregroundStyle(Theme.brandInk) }
                .accessibilityLabel("복사한 매물 링크 붙여넣기")
            }
            TextField(model.placeholder, text: $text).focused($focused).submitLabel(.send).onSubmit(send)
                .autocorrectionDisabled()
            Button(action: send) {
                Image(systemName: "arrow.up").font(.headline).foregroundStyle(.white)
                    .frame(width: 44, height: 44).background(Theme.brandDeep, in: Circle())
            }
            .accessibilityLabel("보내기")
            .disabled(model.busy || text.trimmingCharacters(in: .whitespaces).isEmpty)
        }
        .padding(.leading, 18).padding(6)
        .background(.white, in: Capsule())
        .shadow(color: Theme.ink.opacity(0.08), radius: 8, y: 2)
        .padding(.horizontal, 16).padding(.vertical, 10)
    }

    private func send() { let t = text; text = ""; model.send(t) }
}
