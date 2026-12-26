/**
 * What changed in each version: shown once after an update ("What's new") and in Settings.
 * The only source: CHANGELOG.md is generated from it (`node scripts/changelog-md.js`), and the
 * tests check that both match and that app.json's version has an entry here.
 * Newest first. `date` is the day the version was bumped (YYYY-MM-DD).
 */
export type ChangelogItem = { en: string; vi: string };
export type ChangelogEntry = { version: string; date: string; items: ChangelogItem[] };

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "2.48.1",
    date: "2026-12-26",
    items: [
      { en: "Opening the app now shows Coine on IOMoney's own background, light or dark, instead of a grey placeholder grid.", vi: "Mở app giờ hiện Coine trên nền riêng của IOMoney, có cả sáng và tối, thay cho hình lưới xám mẫu." },
    ]
  },
  {
    version: "2.48.0",
    date: "2026-12-22",
    items: [
      { en: "New theme: National Day (2/9), with red flags and gold stars, lotus ponds, doves and fireworks.", vi: "Theme mới: Quốc khánh 2/9, có cờ đỏ sao vàng, đầm sen, bồ câu và pháo hoa." },
      { en: "Themes now unlock through challenges. Classic and Jungle are always open; Beach, Desert, Cotton Candy and Cosmos need a bronze badge, Black & Gold any gold badge.", vi: "Theme giờ mở bằng thử thách. Mặc định và Rừng nhiệt đới luôn mở; Biển, Sa mạc, Kẹo bông và Vũ trụ cần huy hiệu Đồng, Đen & Vàng cần một huy hiệu Vàng." },
      { en: "Keep it: an unlocked theme locks again after 30 days without finishing a challenge of its kind (warned 7 days ahead); one new finish opens it again. Badges are kept forever.", vi: "Duy trì: theme đã mở sẽ khoá lại sau 30 ngày không hoàn thành thử thách cùng loại (báo trước 7 ngày); hoàn thành 1 lần là mở lại. Huy hiệu giữ mãi." },
      { en: "Event themes (Christmas, Tet, National Day) open 25 days before the event; each challenge finished meanwhile keeps the theme 7 more days, up to 28.", vi: "Theme sự kiện (Giáng sinh, Tết, Quốc khánh) mở từ 25 ngày trước sự kiện; mỗi thử thách hoàn thành trong lúc đó giữ theme thêm 7 ngày, tối đa 28." },
    ]
  },
  {
    version: "2.47.0",
    date: "2026-12-22",
    items: [
      { en: "Four reward themes: Treasure Vault, Zen Garden, Autumn Sky and Lantern Path. Each unlocks with the silver badge of one challenge kind.", vi: "Bốn theme phần thưởng: Kho báu, Vườn thiền, Trời thu và Đường đèn lồng. Mỗi theme mở khoá bằng huy hiệu Bạc của một loại thử thách." },
      { en: "Badges now show bronze, silver and gold metal colours, and the Cotton Candy night moon now draws.", vi: "Huy hiệu giờ có màu đồng, bạc, vàng thật; trăng đêm của Kẹo bông đã hiện." },
    ]
  },
  {
    version: "2.46.0",
    date: "2026-12-22",
    items: [
      { en: "New: spending challenges. Pick a spending cap, no-spend days, cut-down or daily-logging challenge (up to 3 at once) and follow its progress in Planning and on Home.", vi: "Mới: thử thách chi tiêu. Chọn giới hạn chi, ngày không chi, cắt giảm hoặc ghi chép mỗi ngày (tối đa 3 cùng lúc) và theo dõi tiến độ trong Kế hoạch và trên Trang chủ." },
      { en: "Finished challenges earn bronze, silver and gold badges, and future reward themes unlock with them.", vi: "Hoàn thành thử thách để nhận huy hiệu đồng, bạc, vàng; các theme phần thưởng sau này sẽ mở khoá bằng chúng." },
    ]
  },
  {
    version: "2.45.0",
    date: "2026-12-22",
    items: [
      { en: "New theme: Cotton Candy, a pastel pink sky with drifting clouds and falling sugar sprinkles, plus a plum night version.", vi: "Theme mới: Kẹo bông, bầu trời hồng pastel với mây trôi và cốm đường rơi, kèm bản đêm màu mận." },
    ]
  },
  {
    version: "2.44.1",
    date: "2026-12-22",
    items: [
      { en: "Tab bar: the selected tab is now the widest and shows its full label; the others share the rest and slide aside on a switch.", vi: "Thanh tab: tab đang chọn giờ rộng nhất và hiện đủ chữ; các tab còn lại chia phần còn lại và trượt sang khi chuyển." },
    ]
  },
  {
    version: "2.44.0",
    date: "2026-12-22",
    items: [
      { en: "Tab bar items are equal width again: long labels fade at the ends and the selected one scrolls; very narrow items show only the icon.", vi: "Các mục thanh tab lại rộng bằng nhau: chữ dài mờ hai đầu và tab đang chọn chạy chữ; ô quá hẹp chỉ hiện icon." },
      { en: "New Debts icon: a banknote with a two-way arrow.", vi: "Icon Nợ mới: tờ tiền với mũi tên hai chiều." },
    ]
  },
  {
    version: "2.43.2",
    date: "2026-12-22",
    items: [
      { en: "Switching back to a scrolled Home no longer redraws the whole page. Long-press What's new in Settings to show a frame meter for tab switches (off by default).", vi: "Quay lại Trang chủ đã cuộn không còn vẽ lại cả trang. Nhấn giữ Có gì mới trong Cài đặt để bật đồng hồ đo khung hình khi chuyển tab (mặc định tắt)." },
    ]
  },
  {
    version: "2.43.1",
    date: "2026-12-22",
    items: [
      { en: "Smoother switch to Home: its artwork stays drawn while you are on another tab, and the moving pieces no longer redraw the whole picture when they start or stop.", vi: "Chuyển về Trang chủ mượt hơn: tranh trang trí vẫn được giữ khi bạn ở tab khác, và các mảnh chuyển động không còn vẽ lại cả bức tranh khi bắt đầu hay dừng." },
    ]
  },
  {
    version: "2.43.0",
    date: "2026-12-22",
    items: [
      { en: "Pull down to refresh on Home, Ledger, Debts, Contacts and Notes: reloads everything from your device, no internet needed.", vi: "Kéo xuống để làm mới ở Trang chủ, Thu chi, Nợ, Danh bạ và Ghi chú: đọc lại toàn bộ dữ liệu trong máy, không cần mạng." },
    ]
  },
  {
    version: "2.42.3",
    date: "2026-12-19",
    items: [
      { en: "Smoother tab switching: Debts, Contacts and Notes stay ready after the first visit and keep your search and filters.", vi: "Chuyển tab mượt hơn: Nợ, Danh bạ và Ghi chú được giữ sẵn sau lần mở đầu, giữ nguyên ô tìm và bộ lọc." },
    ]
  },
  {
    version: "2.42.2",
    date: "2026-12-19",
    items: [
      { en: "Empty messages in cards (person debts, contacts, backups, planning) now have even spacing instead of touching the card edges.", vi: "Các dòng báo trống trong thẻ (nợ của một người, danh bạ, sao lưu, kế hoạch) giờ có khoảng cách đều, không còn sát viền thẻ." },
    ]
  },
  {
    version: "2.42.1",
    date: "2026-12-19",
    items: [
      { en: "Going back to Home is much smoother: the page stays ready instead of being rebuilt, and its leaves and snow start moving once the switch is done.", vi: "Quay về Trang chủ mượt hơn nhiều: trang được giữ sẵn thay vì dựng lại, và lá/tuyết bắt đầu bay sau khi chuyển tab xong." },
    ]
  },
  {
    version: "2.42.0",
    date: "2026-12-19",
    items: [
      { en: "Every category picker now has a search box: type without accents to find a category, or create a new one straight from the search.", vi: "Mọi chỗ chọn danh mục đều có ô tìm kiếm: gõ không dấu vẫn ra, và tạo danh mục mới ngay từ ô tìm." },
    ]
  },
  {
    version: "2.41.9",
    date: "2026-12-19",
    items: [
      { en: "The Ledger tab is now called Thu chi in Vietnamese, the tab bar animates smoothly without waiting for the new screen, and Vietnamese accent marks are no longer clipped.", vi: "Tab Sổ đổi tên thành Thu chi, thanh tab chuyển mượt mà không phải chờ màn mới, và dấu tiếng Việt không còn bị cắt." },
      { en: "Debt payment rows in the ledger use the note as their title instead of repeating the badge, show one icon badge, and money collected is labelled Debt collected.", vi: "Dòng trả nợ trong Thu chi lấy ghi chú làm tiêu đề thay vì lặp lại nhãn, icon chỉ còn một huy hiệu, và khoản thu được ghi nhãn Thu nợ." },
      { en: "The payment form calls its note Payment note (optional), and the Ledger view in the middle is now Giao dịch in Vietnamese.", vi: "Form trả nợ ghi rõ Ghi chú lần trả (không bắt buộc), và kiểu xem ở giữa màn Thu chi đổi thành Giao dịch." },
    ]
  },
  {
    version: "2.41.8",
    date: "2026-12-19",
    items: [
      { en: "The bottom tab bar gives the selected tab room for its name and slides the highlight smoothly when you switch tabs.", vi: "Thanh tab dưới cùng giãn rộng tab đang chọn cho vừa tên, và nền chọn trượt mượt khi bạn đổi tab." },
    ]
  },
  {
    version: "2.41.7",
    date: "2026-12-19",
    items: [
      { en: "When the Debts list is filtered, a person’s Pay all, Collect all, Remind and account buttons act only on the debts shown in that row.", vi: "Khi lọc danh sách Nợ, các nút Trả hết, Thu hết, Nhắc và tài khoản trên dòng một người chỉ áp dụng cho các khoản đang hiện trong dòng đó." },
    ]
  },
  {
    version: "2.41.6",
    date: "2026-12-18",
    items: [
      { en: "The debt form now asks plainly whether money goes through your account now, with answers that match who owes whom.", vi: "Form nợ giờ hỏi rõ lúc này có tiền đi qua tài khoản của bạn không, với câu trả lời theo đúng chiều ai nợ ai." },
    ]
  },
  {
    version: "2.41.5",
    date: "2026-12-17",
    items: [
      { en: "With amounts hidden, the Home calendar shows each day’s amount again; only the totals above it stay hidden.", vi: "Khi ẩn số tiền, lịch ở Trang chủ hiện lại số tiền từng ngày; chỉ các số tổng phía trên vẫn được che." },
    ]
  },
  {
    version: "2.41.4",
    date: "2026-12-17",
    items: [
      { en: "With amounts hidden, nothing on Home shows money any more: the ? and info buttons are gone, open breakdowns close, and the due-soon cards, charts, insights and calendar are masked too.", vi: "Khi ẩn số tiền, Trang chủ không còn lộ tiền ở đâu: nút ? và nút thông tin được ẩn, bảng chi tiết đang mở tự đóng, thẻ sắp đến hạn, biểu đồ, nhận định và lịch cũng được che." },
    ]
  },
  {
    version: "2.41.3",
    date: "2026-12-17",
    items: [
      { en: "A new split debt starts on They owe me, with the direction switch at the top of the form, so the category is ready without digging.", vi: "Khoản chia nợ mới mở sẵn ở Họ nợ tôi, nút đổi chiều nợ nằm ngay đầu form, nên danh mục có sẵn mà không phải tìm." },
    ]
  },
  {
    version: "2.41.2",
    date: "2026-12-16",
    items: [
      { en: "The split debt form shows its category again, right under the note, suggested from what you type; when no category applies it says why.", vi: "Form chia nợ hiện lại danh mục ngay dưới ghi chú, gợi ý theo những gì bạn gõ; khi không cần danh mục thì ghi rõ lý do." },
    ]
  },
  {
    version: "2.41.1",
    date: "2026-12-16",
    items: [
      { en: "A bill marked paid from its reminder now waits on Home with Record expense or ×, and ? next to Remind me explains when reminders arrive.", vi: "Hoá đơn bấm Đã đóng từ thông báo giờ chờ ở Trang chủ với nút Ghi chi tiêu hoặc ×, và dấu ? cạnh Nhắc tôi giải thích khi nào nhắc hiện ra." },
    ]
  },
  {
    version: "2.41.0",
    date: "2026-12-16",
    items: [
      { en: "Bills: add electricity, water, rent or internet as a bill with a due day, and IOMoney reminds you before and on the day, then daily until it is paid.", vi: "Hoá đơn: thêm tiền điện, nước, nhà hay mạng dưới dạng hoá đơn có ngày đến hạn, IOMoney sẽ nhắc trước và đúng ngày, rồi nhắc mỗi ngày cho tới khi đóng." },
      { en: "Bills due soon show on Home; tap Paid there or on the reminder, and confirm the amount when you are ready.", vi: "Hoá đơn sắp đến hạn hiện ở Trang chủ; bấm Đã đóng ở đó hoặc ngay trên thông báo, rồi xác nhận số tiền khi tiện." },
    ]
  },
  {
    version: "2.40.0",
    date: "2026-12-16",
    items: [
      { en: "The split debt form is shorter: total, note and people first; direction, account and date fold into one line you can open.", vi: "Form chia nợ gọn hơn: tổng tiền, ghi chú và người lên trước; chiều nợ, tài khoản và ngày gộp thành một dòng, chạm để mở." },
      { en: "In a split, your share now gets a suggested category from the note, like when adding a transaction.", vi: "Khi chia nợ, phần của bạn giờ được gợi ý danh mục theo ghi chú, giống lúc nhập giao dịch." },
    ]
  },
  {
    version: "2.39.3",
    date: "2026-12-16",
    items: [
      { en: "Saving a subscription with no price or 0 now says why, right under the price field, and jumps to it.", vi: "Lưu gói đăng ký khi chưa nhập giá hoặc giá bằng 0 giờ báo lý do ngay dưới ô giá và nhảy tới ô đó." },
    ]
  },
  {
    version: "2.39.2",
    date: "2026-12-15",
    items: [
      { en: "On a contact, the amount owed no longer breaks mid-number: it sits on its own line with Remind and Request with QR below.", vi: "Ở trang liên hệ, số tiền nợ không còn bị gãy giữa số: nó nằm trên một dòng riêng, nút Nhắc nợ và QR nhận tiền ở bên dưới." },
    ]
  },
  {
    version: "2.39.1",
    date: "2026-12-15",
    items: [
      { en: "Selecting debts is clearer: the whole card tints evenly, a check replaces the avatar, × clears the selection and the red button says how many debts it deletes.", vi: "Chọn nhiều khoản nợ rõ hơn: cả thẻ tô đều, dấu ✓ thay ảnh đại diện, × để bỏ chọn và nút đỏ ghi rõ xóa bao nhiêu khoản nợ." },
    ]
  },
  {
    version: "2.39.0",
    date: "2026-12-15",
    items: [
      { en: "Ledger and Debts hide the search, tabs and filter while you scroll down and bring them back when you scroll up a little; Debts also gets the Top button.", vi: "Sổ và Nợ ẩn ô tìm kiếm, tab và bộ lọc khi bạn cuộn xuống, cuộn lên một đoạn là hiện lại; màn Nợ cũng có nút Lên đầu." },
    ]
  },
  {
    version: "2.38.0",
    date: "2026-12-15",
    items: [
      { en: "Edit group on a split debt opens the whole split at once: change the total, shares, people or note, and every debt updates together; one undo reverts it.", vi: "Sửa nhóm trên một khoản chia nợ mở cả khoản chia cùng lúc: đổi tổng tiền, phần chia, người hay ghi chú thì mọi khoản nợ cập nhật cùng nhau; một lần hoàn tác là trả lại như cũ." },
      { en: "Saved split groups can be renamed or deleted from Manage next to Groups in the debt form.", vi: "Nhóm chia nợ đã lưu đổi tên hoặc xoá được từ nút Quản lý cạnh Nhóm trong form nợ." },
      { en: "In a split debt, tap the arrow on a person to see their payments as a branch under them.", vi: "Trong khoản chia nợ, chạm mũi tên ở từng người để xem các lần trả của họ thành nhánh bên dưới." },
      { en: "Each person in Debts by person now has one row of actions: the most useful one, + for a new debt, and ⋯ for everything else.", vi: "Mỗi người trong Nợ theo người giờ chỉ còn một hàng nút: nút hợp nhất với họ, + để thêm khoản nợ, và ⋯ cho mọi thao tác khác." },
    ]
  },
  {
    version: "2.37.2",
    date: "2026-12-14",
    items: [
      { en: "A split debt opened in Debts by debt now shows its people as a thread too, matching Debts by person; tap the line to fold it.", vi: "Khoản chia nợ khi mở ở Nợ theo khoản giờ cũng hiện danh sách người dạng cây, giống Nợ theo người; chạm vào đường để thu gọn." },
    ]
  },
  {
    version: "2.37.1",
    date: "2026-12-14",
    items: [
      { en: "Debts by person now read as a thread: thin lines join each person to their debts and each debt to its payments, and tapping a line folds that branch.", vi: "Nợ theo người giờ hiện dạng cây: đường mảnh nối mỗi người với các khoản nợ và mỗi khoản với các lần trả, chạm vào đường để thu gọn nhánh đó." },
    ]
  },
  {
    version: "2.37.0",
    date: "2026-12-14",
    items: [
      { en: "Split a debt between several people: pick everyone at once, split evenly or set each part, include yourself or not. Each person gets their own debt, and Debts by debt shows the group as one row with who has paid. Save the people as a group to pick them again next time.", vi: "Chia nợ cho nhiều người: chọn mọi người một lần, chia đều hoặc nhập riêng từng phần, tính cả bạn hay không. Mỗi người có khoản nợ riêng, còn Nợ theo khoản gộp cả nhóm thành một dòng kèm số người đã trả. Lưu những người này thành nhóm để lần sau chọn lại nhanh." },
    ]
  },
  {
    version: "2.36.3",
    date: "2026-12-14",
    items: [
      { en: "Debts by person: the debts under an opened person are now compact rows led by their note, with the settle button tucked inside each one.", vi: "Nợ theo người: các khoản nợ khi mở một người giờ là dòng gọn, lấy ghi chú làm tiêu đề, nút tất toán nằm trong từng khoản." },
    ]
  },
  {
    version: "2.36.2",
    date: "2026-12-14",
    items: [
      { en: "New subscription icons now show up in Update icon pack within minutes of being added, instead of up to half a day later.", vi: "Icon gói đăng ký mới giờ tải được trong Cập nhật bộ icon chỉ vài phút sau khi thêm, thay vì phải chờ tới nửa ngày." },
    ]
  },
  {
    version: "2.36.1",
    date: "2026-12-14",
    items: [
      { en: "Update icon pack now always gets the newest icons instead of an old copy kept on the phone, and the pack it downloads always matches the update it found.", vi: "Cập nhật bộ icon giờ luôn lấy icon mới nhất thay vì bản cũ lưu trên máy, và bộ icon tải về luôn khớp với bản cập nhật tìm thấy." },
    ]
  },
  {
    version: "2.36.0",
    date: "2026-12-14",
    items: [
      { en: "Receiving accounts now live in Accounts & cards: any bank or wallet account can be switched on to receive money, with its QR and holder name. Your old receiving accounts are moved over once, after a backup, and anything unclear is marked for you to check.", vi: "Tài khoản nhận tiền giờ nằm trong Tài khoản & thẻ: tài khoản ngân hàng hay ví nào cũng bật được \"Dùng để nhận tiền\", kèm mã QR và tên chủ tài khoản. Tài khoản nhận tiền cũ được chuyển sang một lần sau khi sao lưu, chỗ nào không chắc sẽ được đánh dấu để bạn xem." },
    ]
  },
  {
    version: "2.35.4",
    date: "2026-12-13",
    items: [
      { en: "Adding an account now refuses a payment QR that carries a set amount or a transfer note, and asks for the account's receiving QR instead.", vi: "Khi thêm tài khoản, app không nhận mã QR thanh toán có sẵn số tiền hoặc nội dung chuyển khoản, và nhắc bạn quét mã nhận tiền của tài khoản." },
    ]
  },
  {
    version: "2.35.3",
    date: "2026-12-13",
    items: [
      { en: "The This month button now sits right beside the month switcher as a small round button, and the empty row at the bottom of the card is gone.", vi: "Nút \"Tháng này\" giờ là nút tròn nhỏ ngay cạnh ô chuyển tháng, và hàng trống ở đáy thẻ đã được bỏ." },
    ]
  },
  {
    version: "2.35.2",
    date: "2026-12-13",
    items: [
      { en: "The Home subscriptions card is calmer: one monthly total, a small stack of plan icons, and the next renewal below, highlighted when it is close.", vi: "Thẻ Gói đăng ký ở Trang chủ gọn hơn: một con số tổng mỗi tháng, chồng icon gói nhỏ, và lần gia hạn tới ở dưới, nổi bật khi sắp tới hạn." },
    ]
  },
  {
    version: "2.35.1",
    date: "2026-12-13",
    items: [
      { en: "The Totals | Calendar switch shows words, then folds into a narrow pair of round icons.", vi: "Nút Số liệu | Lịch hiện chữ, rồi thu gọn thành hai icon tròn nhỏ gọn." },
      { en: "The Home subscriptions card puts the monthly amount on its own line, with the renewal line using the full width.", vi: "Thẻ Gói đăng ký ở Trang chủ để số tiền mỗi tháng một dòng riêng, dòng gia hạn dùng hết chiều ngang." },
    ]
  },
  {
    version: "2.35.0",
    date: "2026-12-13",
    items: [
      { en: "E-wallets can be linked to your bank accounts and cards: quick picks when moving money, a \"Paid from\" choice when recording spending, and warnings when a linked card is expiring or locked.", vi: "Ví điện tử liên kết được với tài khoản ngân hàng và thẻ: chọn nhanh khi chuyển tiền, chọn \"Trừ từ\" khi ghi chi tiêu, và cảnh báo khi thẻ liên kết sắp hết hạn hoặc bị khoá." },
      { en: "The month arrows on Home are easier to hit; tapping the month no longer jumps back, and a separate This month chip does that instead.", vi: "Mũi tên chuyển tháng ở Trang chủ dễ bấm hơn; chạm vào giữa không còn nhảy về tháng hiện tại, thay bằng nút \"Tháng này\" riêng." },
      { en: "The Totals | Calendar switch shows its labels for 3 seconds, then folds into icons.", vi: "Nút Số liệu | Lịch hiện chữ 3 giây rồi thu gọn thành icon." },
    ]
  },
  {
    version: "2.34.1",
    date: "2026-12-13",
    items: [
      { en: "Bank and e-wallet accounts in Accounts & cards now keep the full account number, with a copy button; cards still keep only the last 4 digits.", vi: "Tài khoản ngân hàng và ví trong Tài khoản & thẻ giờ lưu đủ số tài khoản, có nút sao chép; thẻ vẫn chỉ lưu 4 số cuối." },
      { en: "Adding an account that is already saved now tells you its name instead of making a duplicate.", vi: "Thêm một tài khoản đã lưu rồi thì app báo tên tài khoản đó thay vì tạo bản trùng." },
    ]
  },
  {
    version: "2.34.0",
    date: "2026-12-13",
    items: [
      { en: "Accounts & cards can now scan a payment QR or read one from a photo to fill in the bank, type and last 4 digits, and can also save it to your receiving accounts.", vi: "Tài khoản & thẻ giờ quét được mã QR hoặc đọc QR từ ảnh để tự điền ngân hàng, loại và 4 số cuối, và có thể lưu luôn vào Tài khoản nhận tiền." },
      { en: "Info icons in hint notes now line up with the first line of text.", vi: "Icon ⓘ trong các dòng ghi chú giờ nằm ngang dòng chữ đầu tiên, không còn lệch." },
    ]
  },
  {
    version: "2.33.2",
    date: "2026-12-13",
    items: [
      { en: "Back now returns to the page you came from (for example from Accounts & cards back to Subscriptions), and closes open sheets before leaving a page.", vi: "Nút quay lại giờ về đúng trang bạn vừa đi (ví dụ từ Tài khoản & thẻ về lại Gói đăng ký), và đóng sheet đang mở trước khi rời trang." },
    ]
  },
  {
    version: "2.33.1",
    date: "2026-12-13",
    items: [
      { en: "The card expiry box adds the slash for you as you type (1226 becomes 12/26).", vi: "Ô hết hạn thẻ tự thêm dấu gạch chéo khi gõ (1226 thành 12/26)." },
    ]
  },
  {
    version: "2.33.0",
    date: "2026-12-13",
    items: [
      { en: "Subscriptions get brand icons: 43 built in, and a fuller set of about 250 you can download. Pick one yourself or let the app match it by name or manage link.", vi: "Gói đăng ký có icon thương hiệu: 43 icon có sẵn, cùng bộ đầy đủ khoảng 250 icon tải thêm. Tự chọn hoặc để app tự nhận theo tên hay link quản lý." },
      { en: "New Downloads settings: automatic updates (exchange rates, icons) run on Wi-Fi only unless you allow mobile data, and a manual download on mobile data asks first, with a Don't ask again option.", vi: "Mục Tải dữ liệu mới trong Cài đặt: tự cập nhật (tỷ giá, icon) chỉ chạy khi có Wi-Fi trừ khi bạn cho phép dữ liệu di động; tải thủ công bằng dữ liệu di động sẽ hỏi trước, có tuỳ chọn Không hỏi lại." },
      { en: "Manage-link suggestions sit on one scrolling line.", vi: "Gợi ý link quản lý gói nằm gọn trên một hàng cuộn ngang." },
    ]
  },
  {
    version: "2.32.1",
    date: "2026-12-13",
    items: [
      { en: "Fixed a crash when opening a debt to edit it, a transfer, or quick settle.", vi: "Sửa lỗi văng app khi mở sửa khoản nợ, chuyển tiền hoặc tất toán nhanh." },
    ]
  },
  {
    version: "2.32.0",
    date: "2026-12-13",
    items: [
      { en: "New Accounts & cards screen in Settings: banks, e-wallets and cards with their logos, card expiry and status. Only the last 4 digits of a card are ever kept.", vi: "Màn hình Tài khoản & thẻ mới trong Cài đặt: ngân hàng, ví điện tử và thẻ kèm logo, hạn thẻ và trạng thái. App chỉ giữ 4 số cuối của thẻ." },
      { en: "Link subscriptions to the card that pays them: see which plans use a card, and get a warning when that card is expiring, locked or closed.", vi: "Liên kết gói với thẻ đang trả tiền: xem thẻ nào đang trả những gói nào, và được cảnh báo khi thẻ sắp hết hạn, bị khoá hoặc đã đóng." },
      { en: "Account pickers show logos and have an Add account entry; the old Accounts section in Planning moved to the new screen.", vi: "Ô chọn tài khoản có logo và mục Thêm tài khoản; mục Tài khoản cũ ở Kế hoạch đã chuyển sang màn hình mới." },
      { en: "A subscription can keep a link to where you manage or cancel it (Google Play, App Store, Netflix…), opened from its details.", vi: "Gói đăng ký có thể lưu link nơi quản lý hoặc huỷ gói (CH Play, App Store, Netflix…), mở ngay từ chi tiết gói." },
      { en: "Renewals and trials ending within 7 days stand out, and dates show the year when it isn't this year.", vi: "Gói sắp gia hạn hoặc sắp hết dùng thử trong 7 ngày được tô nổi, ngày khác năm nay hiện kèm năm." },
      { en: "\"?\" help opens a small sheet. Settling debts and other actions with Undo now also appear in the notification bell.", vi: "Nút \"?\" mở một sheet nhỏ. Tất toán nợ và các thao tác có Hoàn tác giờ cũng hiện trong chuông thông báo." },
    ]
  },
  {
    version: "2.31.0",
    date: "2026-12-13",
    items: [
      { en: "Exchange rates update themselves from Vietcombank's selling rate when you're online (about twice a day at most), with an Update now button in Settings. They're only used for estimates; recorded amounts are always what the bank took.", vi: "Tỷ giá tự cập nhật theo giá bán ra của Vietcombank khi có mạng (tối đa khoảng 2 lần mỗi ngày), có nút Cập nhật ngay trong Cài đặt. Tỷ giá chỉ dùng để ước tính; số tiền ghi sổ luôn là số ngân hàng đã trừ." },
      { en: "The \"Tax + fees (%)\" field is gone: enter the price you see, and after the first charge each plan learns its real cost. Estimates before that are marked as provisional.", vi: "Bỏ ô \"Thuế + phí (%)\": nhập giá bạn thấy, sau lần trừ tiền đầu tiên mỗi gói tự học chi phí thật. Trước đó số ước tính được ghi là tạm tính." },
      { en: "\"?\" help now opens a small bubble with one short sentence, without pushing the form down.", vi: "Nút \"?\" giờ mở một bong bóng nhỏ với một câu ngắn, không đẩy form xuống." },
      { en: "Money fields group thousands as you type, and the calculator button sits evenly inside the field.", vi: "Ô nhập tiền ngăn cách hàng nghìn ngay khi gõ, nút máy tính nằm cân đối trong ô." },
    ]
  },
  {
    version: "2.30.0",
    date: "2026-12-13",
    items: [
      { en: "Foreign-currency plans now forecast what you really pay: after the first charge each plan learns its own rate from what the bank took, tax and card fees included.", vi: "Gói ngoại tệ giờ dự báo đúng số tiền thật: sau lần trừ tiền đầu tiên, mỗi gói tự học tỷ giá riêng từ số ngân hàng đã trừ, gồm cả thuế và phí thẻ." },
      { en: "New \"Tax + fees (%)\" field for a foreign plan's first period, and each payment shows how far it was from the list price.", vi: "Thêm ô \"Thuế + phí (%)\" cho kỳ đầu của gói ngoại tệ, và mỗi lần trả hiện chênh lệch so với giá niêm yết." },
      { en: "\"?\" buttons explain the rate, tax and fee fields, the monthly fixed cost and payment differences.", vi: "Nút \"?\" giải thích tỷ giá, ô thuế phí, chi cố định mỗi tháng và phần chênh lệch của từng lần trả." },
      { en: "The + menu can now add a subscription or a note.", vi: "Nút + giờ thêm được gói đăng ký và ghi chú." },
      { en: "Home: the subscriptions card has its own section header, and a proper empty state with an add button.", vi: "Trang chủ: thẻ gói đăng ký có tiêu đề mục riêng và giao diện trống gọn gàng kèm nút thêm gói." },
      { en: "Delete rows in action sheets show a red icon circle instead of a brown one.", vi: "Dòng Xóa trong các bảng thao tác có vòng tròn icon màu đỏ thay vì nâu." },
    ]
  },
  {
    version: "2.29.0",
    date: "2026-12-13",
    items: [
      { en: "New Subscriptions page: track plans, trials and cancelled renewals, see your fixed costs per month and year, and confirm each renewal without double entries.", vi: "Trang Gói đăng ký mới: theo dõi gói, dùng thử và gói đã huỷ gia hạn, xem chi cố định theo tháng và năm, xác nhận từng kỳ gia hạn mà không bị ghi trùng." },
      { en: "Share a plan with people: their parts become debts each period, with a QR to ask them to pay.", vi: "Chia gói với người khác: phần của họ thành khoản nợ mỗi kỳ, kèm QR để đòi." },
      { en: "Plans in foreign currencies, renewal reminders on your phone, and bank notifications matched by merchant name.", vi: "Gói trả bằng ngoại tệ, nhắc gia hạn trên điện thoại, và khớp thông báo ngân hàng theo tên dịch vụ." },
      { en: "An eye button hides the totals on Home, Ledger and Debts.", vi: "Nút con mắt để che các số tổng ở Trang chủ, Sổ và Nợ." },
      { en: "Saving several things at once no longer fails, and light themes have more readable colors.", vi: "Lưu nhiều thứ cùng lúc không còn bị lỗi; màu chữ ở theme sáng dễ đọc hơn." }
    ]
  },
  {
    version: "2.28.1",
    date: "2026-12-10",
    items: [
      { en: "Request with QR now shows what is left after this payment, or that it pays the debt off in full.", vi: "QR nhận tiền giờ hiện số còn lại sau lần trả này, hoặc báo trả đủ khoản nợ." }
    ]
  },
  {
    version: "2.28.0",
    date: "2026-12-09",
    items: [
      { en: "Request with QR: show a QR with the amount owed so people can pay you back, or share it as an image. Add your receiving accounts in Settings.", vi: "QR nhận tiền: hiện mã QR kèm số tiền để người khác trả nợ cho bạn, hoặc chia sẻ thành ảnh. Thêm tài khoản nhận tiền trong Cài đặt." },
      { en: "With bank notifications on, IOMoney notices when that money arrives and asks before recording the repayment.", vi: "Khi bật đọc thông báo ngân hàng, IOMoney nhận ra khi khoản tiền đó về và hỏi bạn trước khi ghi nhận trả nợ." },
      { en: "A cleaner calendar without the panel, and the card resizes smoothly when switching to and from the calendar.", vi: "Lịch gọn hơn, bỏ khung nền; card co giãn mượt khi chuyển qua lại giữa Số liệu và Lịch." }
    ]
  },
  {
    version: "2.27.2",
    date: "2026-12-09",
    items: [
      { en: "A roomier calendar with softer, matching corners.", vi: "Lịch thoáng hơn, bo góc mềm và đồng bộ hơn." },
      { en: "Switching between Totals and Calendar now fades smoothly.", vi: "Chuyển giữa Số liệu và Lịch giờ có hiệu ứng mượt." }
    ]
  },
  {
    version: "2.27.1",
    date: "2026-12-09",
    items: [
      { en: "Calendar colors now rank days within the month, so one big day no longer makes every other day look the same.", vi: "Màu lịch giờ xếp hạng các ngày trong tháng, một ngày tiêu lớn không còn làm mọi ngày khác cùng một màu." },
      { en: "In Net, days that ended positive are green and negative days are red; empty days get a soft background.", vi: "Ở chế độ Ròng, ngày dương tô xanh, ngày âm tô đỏ; ngày không có giao dịch có nền nhạt cho dễ nhìn." }
    ]
  },
  {
    version: "2.27.0",
    date: "2026-12-09",
    items: [
      { en: "In calendar mode, tap Income or Expense to show only that on the calendar; tap again or tap Net to show both.", vi: "Ở chế độ Lịch, bấm Thu nhập hoặc Chi tiêu để lịch chỉ hiện khoản đó; bấm lại hoặc bấm Ròng để hiện cả hai." },
      { en: "Tapping a day opens the Ledger with the same filter; hold a chip to open that month in the Ledger.", vi: "Bấm một ngày sẽ mở Sổ với đúng bộ lọc đó; nhấn giữ ô để mở cả tháng trong Sổ." }
    ]
  },
  {
    version: "2.26.0",
    date: "2026-12-09",
    items: [
      { en: "New Month range period: pick From month and To month to see income and spending across several months.", vi: "Kiểu kỳ mới Nhiều tháng: chọn Từ tháng và Đến tháng để xem thu chi qua nhiều tháng." },
      { en: "The calendar has its own month arrows and no longer follows the period; switch with the clearer Totals | Calendar control.", vi: "Lịch có nút chuyển tháng riêng, không còn đi theo kỳ; chuyển chế độ bằng công tắc Số liệu | Lịch rõ ràng hơn." },
      { en: "Tidier details: the top row stays on one line, warmer calendar colors, and consistent switches and buttons.", vi: "Chỉnh chi tiết: hàng trên cùng luôn một dòng, màu lịch rõ hơn, công tắc và nút bấm đồng bộ hơn." }
    ]
  },
  {
    version: "2.25.0",
    date: "2026-12-09",
    items: [
      { en: "The month calendar now lives in the top card: tap the button next to the period to switch between totals and calendar. Your choice is remembered.", vi: "Lịch tháng giờ nằm trong thẻ đầu trang: bấm nút cạnh chip kỳ để chuyển giữa số liệu và lịch. App nhớ lựa chọn của bạn." },
      { en: "The calendar follows the Dashboard period: one period control for everything; days outside a custom range are dimmed.", vi: "Lịch theo kỳ của Tổng quan: chỉ một bộ chọn kỳ cho tất cả; ngày ngoài khoảng tuỳ chọn được làm mờ." }
    ]
  },
  {
    version: "2.24.2",
    date: "2026-12-09",
    items: [
      { en: "Paying a MoMo wallet with the MoMo button now just opens MoMo, since MoMo refuses its own QR as a bank transfer.", vi: "Trả cho ví MoMo bằng nút MoMo giờ chỉ mở app MoMo, vì MoMo không nhận QR của chính nó dưới dạng chuyển ngân hàng." }
    ]
  },
  {
    version: "2.24.1",
    date: "2026-12-09",
    items: [
      { en: "Fixed a rare database error that could make adding or editing fail; the app now quietly tries again.", vi: "Sửa lỗi database hiếm gặp khiến thêm hoặc sửa thỉnh thoảng thất bại; giờ app tự thử lại." }
    ]
  },
  {
    version: "2.24.0",
    date: "2026-12-09",
    items: [
      { en: "New month calendar on the Dashboard: each day shows its net, tinted by how much you spent, with the month totals below.", vi: "Lịch tháng mới trên Tổng quan: mỗi ngày hiện số chênh lệch thu-chi, tô màu đậm nhạt theo mức chi, kèm tổng tháng bên dưới." },
      { en: "Tap a day to see that day in the Ledger.", vi: "Bấm vào một ngày để xem các giao dịch của ngày đó trong Sổ." }
    ]
  },
  {
    version: "2.23.0",
    date: "2026-12-08",
    items: [
      { en: "Techcombank, MoMo and Zalopay buttons now send the QR picture straight in, opening the transfer with the account filled in.", vi: "Nút Techcombank, MoMo và Zalopay giờ gửi thẳng ảnh QR vào app, mở màn chuyển tiền đã điền sẵn tài khoản." },
      { en: "If an app does not take the picture, it simply opens as before. Turn it off per app by long-pressing Other….", vi: "Nếu app không nhận ảnh thì vẫn chỉ mở app như trước. Tắt cho từng app bằng cách nhấn giữ Khác…." }
    ]
  },
  {
    version: "2.22.1",
    date: "2026-12-08",
    items: [
      { en: "The bank app row shows just your 2 most recently opened apps plus Other…, instead of growing with every pick; shorter names (TCB, STB, VTB…).", vi: "Hàng app ngân hàng chỉ hiện 2 app bạn mở gần nhất cùng nút Khác…, không còn dài ra mỗi lần chọn; tên ngắn gọn (TCB, STB, VTB…)." },
      { en: "The same QR is saved to your gallery only once, however many times you tap.", vi: "Cùng một QR chỉ lưu vào thư viện một lần, bấm bao nhiêu lần cũng vậy." },
      { en: "Experimental: long-press Other… to see which banking apps accept a shared QR picture, and try sending it straight to them.", vi: "Thử nghiệm: nhấn giữ Khác… để xem app ngân hàng nào nhận ảnh QR gửi thẳng vào, và bật thử cho từng app." }
    ]
  },
  {
    version: "2.22.0",
    date: "2026-12-08",
    items: [
      { en: "Pay sheets have an Other… button to open another banking app on the spot; it is added to your apps.", vi: "Sheet trả tiền có nút Khác… để mở app ngân hàng khác ngay tại chỗ; app đó được thêm vào danh sách của bạn." },
      { en: "12 more banking apps: Cake, Timo, MyVIB, HDBank, SHB SAHA, OCB OMNI, MSB mBank, SeAMobile, LPBank Plus, Eximbank EDigi, Nam A Bank, Shinhan SOL.", vi: "Thêm 12 app ngân hàng: Cake, Timo, MyVIB, HDBank, SHB SAHA, OCB OMNI, MSB mBank, SeAMobile, LPBank Plus, Eximbank EDigi, Nam A Bank, Shinhan SOL." },
      { en: "Copy the account number with the small icon next to it on the QR card.", vi: "Sao chép số tài khoản bằng icon nhỏ ngay cạnh số trên thẻ QR." }
    ]
  },
  {
    version: "2.21.0",
    date: "2026-12-08",
    items: [
      {
        en: "Category lists show your 5 most recently used categories first, under Recent; the full A–Z list stays below.",
        vi: "Danh sách danh mục hiện 5 danh mục bạn dùng gần nhất lên đầu, trong mục Gần đây; danh sách A–Z đầy đủ vẫn ở bên dưới."
      },
      { en: "Works when adding transactions, debts, and changing the category of several transactions.", vi: "Áp dụng khi thêm giao dịch, thêm khoản nợ và đổi danh mục nhiều giao dịch cùng lúc." }
    ]
  },
  {
    version: "2.20.1",
    date: "2026-12-08",
    items: [
      {
        en: "Settle with a person: each account now has Open MB / Open MoMo… buttons, with the amount you actually owe after what they owe you.",
        vi: "Tất toán với một người: mỗi tài khoản có nút Mở MB / Mở MoMo…, với đúng số tiền bạn còn phải trả sau khi trừ phần họ nợ bạn."
      },
      { en: "Back in the app, tap Transferred to settle those debts in one go, recorded once.", vi: "Quay lại app, chọn Đã chuyển để tất toán các khoản đó luôn, chỉ ghi một lần." },
      { en: "Wallets like MoMo get the open-app buttons too.", vi: "Ví như MoMo cũng có nút mở app." }
    ]
  },
  {
    version: "2.20.0",
    date: "2026-12-07",
    items: [
      {
        en: "Debts tab: the Pay sheet now has Open MB / Open MoMo… buttons under each account, so you can open your bank app with the amount left to pay.",
        vi: "Tab Nợ: sheet Trả có luôn nút Mở MB / Mở MoMo… dưới mỗi tài khoản, mở app ngân hàng với đúng số tiền còn nợ."
      },
      { en: "When paying part of a debt, the bank app uses the amount you typed.", vi: "Khi trả một phần, app ngân hàng dùng đúng số tiền bạn vừa nhập." }
    ]
  },
  {
    version: "2.19.0",
    date: "2026-12-07",
    items: [
      {
        en: "Quick pay opens your banking or wallet app in one tap: the QR is saved to your gallery and the note copied, then pick Scan QR → image.",
        vi: "Trả nhanh mở app ngân hàng hoặc ví chỉ một chạm: QR được lưu vào thư viện, nội dung được sao chép, rồi chọn Quét QR → Ảnh."
      },
      { en: "Choose your apps in Settings → Defaults for new entries → Open with.", vi: "Chọn app hay dùng ở Cài đặt → Mặc định khi thêm mới → Mở bằng app." }
    ]
  },
  {
    version: "2.18.0",
    date: "2026-12-07",
    items: [
      { en: "Pay a debt by QR: the QR carries the amount and transfer note; open it with Pay by QR on a bank card.", vi: "Trả nợ bằng QR: QR có sẵn số tiền và nội dung; mở bằng nút Trả bằng QR trên thẻ ngân hàng." },
      { en: "After paying, the app asks if you transferred and records it in one tap.", vi: "Chuyển xong quay lại, app hỏi đã chuyển chưa và ghi khoản trả chỉ với một chạm." },
      { en: "Experimental: spot the transfer in your bank notification and record it automatically (Settings → Defaults for new entries).", vi: "Thử nghiệm: tự nhận ra khoản đã chuyển qua thông báo ngân hàng và ghi luôn (Cài đặt → Mặc định khi thêm mới)." },
      { en: "Notes tab redesigned; short contact names sit centred on their avatar.", vi: "Tab Ghi chú được làm lại; tên ngắn trong danh bạ nằm giữa avatar." }
    ]
  },
  {
    version: "2.17.0",
    date: "2026-12-06",
    items: [
      {
        en: "Note suggestions by first letters: type \"bbxx\" to get \"bánh bao xá xíu\". Notes containing what you typed still come first.",
        vi: "Gợi ý ghi chú theo chữ cái đầu: gõ \"bbxx\" ra \"bánh bao xá xíu\". Ghi chú chứa đúng chữ bạn gõ vẫn hiện trước."
      },
      { en: "Note suggestions ignore Vietnamese marks: \"banh\" finds \"bánh\".", vi: "Gợi ý ghi chú không cần gõ dấu: \"banh\" cũng ra \"bánh\"." }
    ]
  },
  {
    version: "2.16.0",
    date: "2026-12-06",
    items: [
      {
        en: "What's new: see what changed after each update, and anytime in Settings.",
        vi: "Có gì mới: xem thay đổi sau mỗi lần cập nhật, và bất cứ lúc nào trong Cài đặt."
      },
      { en: "The Import from phone button fits on one line.", vi: "Nút Nhập từ điện thoại gọn trên một dòng." },
      { en: "The Debts tab keeps its name; Contacts sits inside it.", vi: "Tab Nợ giữ tên cũ, Danh bạ nằm ngay bên trong." },
      { en: "Profile: name first, avatars in swipeable pages.", vi: "Hồ sơ: tên ở trên, avatar chia trang để vuốt." }
    ]
  },
  {
    version: "2.15.0",
    date: "2026-12-06",
    items: [
      {
        en: "New Contacts view inside the Debts tab: switch between Debts and Contacts at the top.",
        vi: "Danh bạ nằm ngay trong tab Nợ: chuyển giữa Nợ và Danh bạ ở trên cùng."
      },
      {
        en: "Settings reorganized: tools first, maintenance last; entry defaults open in a sheet.",
        vi: "Cài đặt được sắp xếp lại: công cụ lên đầu, bảo trì xuống cuối; mặc định khi thêm mới mở trong một sheet."
      },
      { en: "Row icons line up with the title.", vi: "Icon đầu dòng thẳng hàng với tiêu đề." }
    ]
  },
  {
    version: "2.14.3",
    date: "2026-12-06",
    items: [{ en: "List rows have even padding on all sides.", vi: "Các dòng trong danh sách có khoảng đệm đều bốn phía." }]
  },
  {
    version: "2.14.2",
    date: "2026-12-05",
    items: [{ en: "Tidier spacing in Settings → Defaults for new entries.", vi: "Khoảng cách gọn hơn ở Cài đặt → Mặc định khi thêm mới." }]
  },
  {
    version: "2.14.1",
    date: "2026-12-05",
    items: [
      {
        en: "Fixed the Filter button disappearing when opening Ledger from a Home card.",
        vi: "Sửa lỗi nút Lọc biến mất khi mở Sổ từ thẻ ở Trang chủ."
      }
    ]
  },
  {
    version: "2.14.0",
    date: "2026-12-05",
    items: [{ en: "New entries suggest a category from your past records.", vi: "Giao dịch mới tự gợi ý danh mục theo các ghi chép cũ." }]
  },
  {
    version: "2.13.0",
    date: "2026-12-05",
    items: [
      {
        en: "Set default values for new transactions and debts in Settings.",
        vi: "Đặt giá trị mặc định cho giao dịch và khoản nợ mới trong Cài đặt."
      },
      { en: "Clearer debt wording.", vi: "Cách gọi khoản nợ rõ ràng hơn." }
    ]
  },
  {
    version: "2.12.4",
    date: "2026-12-05",
    items: [
      {
        en: "Fixed Ledger sometimes showing old rows; fixed the Christmas tree art.",
        vi: "Sửa lỗi Sổ đôi khi hiện dữ liệu cũ; sửa hình cây thông Noel."
      }
    ]
  }
];

/** Settings key: the newest version whose changes the user has seen. */
export const LAST_SEEN_CHANGELOG_SETTING = "lastSeenChangelogVersion";
/** At most this many versions in the sheet shown after an update. */
export const WHATS_NEW_LIMIT = 3;

function parts(version: string): number[] {
  return version.split(".").map((part) => Number.parseInt(part, 10) || 0);
}

/** < 0 when `a` is older than `b`, 0 when the same, > 0 when newer ("2.10.0" > "2.9.1"). */
export function compareVersions(a: string, b: string): number {
  const left = parts(a);
  const right = parts(b);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Every version up to `current` (a version listed here but not released yet stays hidden). */
export function changelogUpTo(current: string, log: ChangelogEntry[] = CHANGELOG): ChangelogEntry[] {
  return log.filter((entry) => compareVersions(entry.version, current) <= 0);
}

export type WhatsNewPlan = {
  /** Versions to show now, newest first; empty: show nothing. */
  show: ChangelogEntry[];
  /** Save this as the last seen version right away (nothing to show, but remember it). */
  saveNow: string | null;
};

/**
 * What to do when the app opens. `lastSeen`: the saved version (null before this feature or on a
 * new install). `hasData`: the user has records, so this is an update, not a new install.
 * - New install: show nothing, remember the current version.
 * - Updated: the versions after the one seen, up to the current one, at most WHATS_NEW_LIMIT.
 *   No saved version yet (updated from before this feature): only the current version.
 * - Already seen (or an older app opened on newer data): nothing.
 */
export function planWhatsNew(current: string, lastSeen: string | null, hasData: boolean, log: ChangelogEntry[] = CHANGELOG): WhatsNewPlan {
  const seen = lastSeen?.trim() || null;
  if (!seen) {
    if (!hasData) return { show: [], saveNow: current };
    const entry = log.find((item) => compareVersions(item.version, current) === 0);
    return entry ? { show: [entry], saveNow: null } : { show: [], saveNow: current };
  }
  if (compareVersions(current, seen) <= 0) return { show: [], saveNow: null };
  const show = changelogUpTo(current, log)
    .filter((entry) => compareVersions(entry.version, seen) > 0)
    .slice(0, WHATS_NEW_LIMIT);
  return show.length > 0 ? { show, saveNow: null } : { show: [], saveNow: current };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "6 Dec 2026" in English, "6/12/2026" in Vietnamese. */
export function changelogDate(date: string, language: "en" | "vi"): string {
  const [year, month, day] = date.split("-").map((part) => Number.parseInt(part, 10));
  if (!year || !month || !day) return date;
  return language === "vi" ? `${day}/${month}/${year}` : `${day} ${MONTHS[month - 1]} ${year}`;
}

/** Markdown for CHANGELOG.md (English, then the Vietnamese line under each item). */
export function changelogMarkdown(log: ChangelogEntry[] = CHANGELOG): string {
  const lines = [
    "# Changelog",
    "",
    "Generated from `src/domain/changelog.ts` by `node scripts/changelog-md.js`; edit that file, not this one.",
    ""
  ];
  for (const entry of log) {
    lines.push(`## ${entry.version} · ${entry.date}`, "");
    for (const item of entry.items) lines.push(`- ${item.en}`, `  - ${item.vi}`);
    lines.push("");
  }
  return lines.join("\n");
}
