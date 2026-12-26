import SwiftUI

struct ResultView: View {
    let result: JudgeResult
    var onAnother: (() -> Void)?
    @Environment(\.dismiss) private var dismiss

    private var input: JudgeInput { result.input }
    private var enough: Bool { result.count >= 8 }

    var body: some View {
        ScrollView {
            VStack(spacing: 14) {
                verdictCard
                if result.verdict == .bait { baitCard }
                if enough { numbers }
                if !result.recent.isEmpty { deals }
                basis
            }
            .padding(20)
        }
        .background(Theme.bg)
        .navigationTitle("판정 결과")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                if enough { ShareLink(item: shareText) { Label("공유", systemImage: "square.and.arrow.up") } }
            }
        }
        .safeAreaInset(edge: .bottom) {
            Button("다른 방 비교") { onAnother?(); dismiss() }
                .buttonStyle(PrimaryButton())
                .padding(.horizontal, 20).padding(.vertical, 10)
                .background(Theme.bg)
        }
    }

    private var price: String { input.jeonse ? "전세 \(Fmt.won(input.deposit))" : "보증금 \(Fmt.won(input.deposit)) · 월세 \(Fmt.n(input.rent))만원" }
    private var percentText: String {
        let p = Int((result.percentile * 100).rounded())
        return p <= 50 ? "싼 쪽 \(max(1, p))%" : "비싼 쪽 \(max(1, 100 - p))%"
    }

    private var verdictCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("\(input.place) · \(price)").font(.footnote).foregroundStyle(Theme.sub)
            VerdictBadge(verdict: result.verdict)
            Text(result.verdict.title).font(.title.weight(.black))
            if enough {
                Text("비슷한 집 \(Fmt.n(result.count))건 중 \(percentText) 위치예요." + (result.count < 30 ? " 거래가 적어서 참고만 하세요." : ""))
                    .font(.subheadline).foregroundStyle(Theme.sub)
                meter
            } else {
                Text("방 크기를 「몰라요」로 하거나 동 대신 구 이름으로 다시 비교해 보세요.").font(.subheadline).foregroundStyle(Theme.sub)
            }
            if result.verdict == .feeTrick, let fee = input.fee {
                Text("월세만 보면 아주 싸지만 관리비 \(Fmt.n(fee))만원을 합치면 평범한 가격이에요. 관리비에 무엇이 포함됐는지 확인하세요.").font(.subheadline)
            }
        }
        .card(20)
    }

    private var meter: some View {
        VStack(spacing: 8) {
            GeometryReader { g in
                HStack(spacing: 0) {
                    Color(hex: 0xBBF7D0).frame(width: g.size.width * 0.6)
                    Color(hex: 0xFDE68A).frame(width: g.size.width * 0.2)
                    Color(hex: 0xFECACA)
                }
                .clipShape(Capsule())
                .overlay(alignment: .leading) {
                    Capsule().fill(Theme.ink).frame(width: 6, height: 24)
                        .overlay(Capsule().stroke(.white, lineWidth: 2))
                        .offset(x: g.size.width * min(0.97, max(0.01, result.percentile)) - 3)
                }
            }
            .frame(height: 12)
            HStack { Text("싼 편"); Spacer(); Text("비싼 편") }.font(.caption).foregroundStyle(Theme.sub)
        }
        .padding(.top, 6)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("비슷한 집 중 \(percentText)")
    }

    private var baitCard: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("미끼매물일 수 있어요").font(.headline)
            Text("이보다 싸게 계약된 집이 드물어요. 방문 전에 실제로 있는 방인지 묻고, 집을 보기 전에는 돈을 보내지 마세요.").font(.subheadline)
        }
        .card()
    }

    private var numbers: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible())], spacing: 10) {
            if input.jeonse {
                tile("적정 전세", "\(Fmt.won(result.low))~", "\(Fmt.won(result.high))까지")
                tile("중간값", Fmt.won(result.mid), "면적을 맞춰 계산")
            } else {
                tile("내 보증금이면", "\(Fmt.n(result.low))~\(Fmt.n(result.high))만원", "중간 \(Fmt.n(result.mid))만원")
                tile("협상 목표", input.rent > result.mid + 1 ? "\(Fmt.n(result.mid))만원" : "이대로 괜찮아요",
                     input.rent > result.mid + 1 ? "\(Fmt.n(input.rent - result.mid))만원 낮춰 보세요" : "중간값 수준이거나 그보다 낮아요")
                if let fee = input.fee {
                    tile("월 실제 부담", "\(Fmt.n(result.monthlyTotal))만원", "월세 \(Fmt.n(input.rent)) + 관리비 \(Fmt.n(fee))")
                }
                tile("전세로 환산하면", Fmt.won(result.asJeonse), "전환율 연 6% 기준")
            }
        }
    }

    private func tile(_ title: String, _ value: String, _ note: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.caption).foregroundStyle(Theme.sub)
            Text(value).font(.title3.weight(.black)).minimumScaleFactor(0.7).lineLimit(1)
            Text(note).font(.caption).foregroundStyle(Theme.sub)
            Spacer(minLength: 0)
        }
        .frame(maxHeight: .infinity, alignment: .top)
        .card(14)
    }

    private var deals: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("비슷한 최근 실거래").font(.headline).padding(.bottom, 8)
            ForEach(Array(result.recent.enumerated()), id: \.offset) { _, d in
                Divider()
                HStack {
                    Text("\(d.dong) · \(d.pyeong)평 · \(d.month % 100)월")
                    Spacer()
                    Text(input.jeonse ? Fmt.won(d.deposit) : "\(Fmt.n(d.deposit)) / \(Fmt.n(d.rent))").bold()
                }
                .font(.subheadline).padding(.vertical, 11)
            }
        }
        .card()
    }

    private var basis: some View {
        var parts = ["국토교통부 전월세 실거래 신고 자료", "신규 계약", "아파트 제외"]
        if let a = input.area { parts.append("전용 \(Fmt.n(a * 0.75))~\(Fmt.n(a * 1.25))㎡") } else { parts.append("전용 23㎡(7평) 이하") }
        if let b = result.band { parts.append("보증금 \(Fmt.won(b.lowerBound))~\(Fmt.won(b.upperBound))") }
        if result.dongFallback { parts.append("동 거래가 적어 구 전체와 비교") }
        return Text("비교 기준 · " + parts.joined(separator: " · ") + "\n참고용 정보이며 관리비·층·방향·옵션은 반영되지 않아요.")
            .font(.caption).foregroundStyle(Theme.sub).frame(maxWidth: .infinity, alignment: .leading)
    }

    private var shareText: String {
        "\(input.place) \(price)\n→ \(result.verdict.title) (비슷한 집 \(Fmt.n(result.count))건 중 \(percentText))\n월세각에서 확인: \(SiteData.site.absoluteString)/?from=ios"
    }
}
