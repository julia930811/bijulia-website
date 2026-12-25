import { products, collections } from "./data.js?v=25";

const STORAGE_KEY = "bijulia-lang";
const zhMeta = "BiJulia 是少量手工飾品。項鍊與貝殼貼紙，從舊日花園、蕾絲與被遺忘的小物而來。";
const enMeta = "BiJulia is a small studio of handmade jewelry. Necklaces and shell stickers, from an old garden, lace, and little forgotten things.";

export let lang = "zh";

try {
  if (localStorage.getItem(STORAGE_KEY) === "en") lang = "en";
} catch (error) {
  lang = "zh";
}

const en = {
  "語言": "Language",
  "排序": "Sort",
  "幣別": "Currency",
  "總覽": "Overview",
  "後台": "Studio",
  "營運數據": "Management Dashboard",
  "營運數據 — BiJulia": "Management Dashboard — BiJulia",
  "銷售與營運分析": "Sales Overview & Business Analytics",
  "開始日期": "Start Date",
  "結束日期": "End Date",
  "套用篩選": "Apply Filter",
  "重設篩選": "Reset Filter",
  "今天": "Today",
  "近 7 天": "Last 7 Days",
  "近 30 天": "Last 30 Days",
  "本月": "This Month",
  "全部時間": "All Time",
  "開始日期要早於結束日期。": "Start Date must be on or before End Date.",
  "總銷售額": "Total Sales",
  "已核准訂單數": "Approved Orders",
  "平均訂單金額": "Average Order Value",
  "待審核訂單": "Pending Orders",
  "待審核": "Pending",
  "已核准": "Approved",
  "已核准訂單的商品金額加總，不含運費，依核准日期篩選。": "Sum of item prices on approved orders, excluding shipping, filtered by approval date.",
  "每張已核准訂單只算一次，依核准日期篩選。": "Each approved order is counted once, by its approval date.",
  "總銷售額除以已核准訂單數。沒有訂單時是 NT$0。": "Total Sales divided by Approved Orders. NT$0 when there are no orders.",
  "仍在等待核准的訂單，依訂單建立日期篩選。": "Orders still waiting for approval, filtered by the date they were placed.",
  "分類銷售": "Sales by Category",
  "每一種項鍊各一條，貼紙另外一條。金額用下單時存下的價格，不含運費。": "Each necklace has its own bar. Stickers stay on a separate bar. Amounts use the price saved on the order, excluding shipping.",
  "訂單狀態": "Order Status",
  "這個範圍裡待審核、已核准、訂單紀錄的數量和比例。": "The count and share of pending, approved, and filed orders in this range.",
  "顧客會員等級分布": "Customer Membership Distribution",
  "所選期間內有已確認付款訂單的顧客，依目前會員等級計算。同一位顧客只算一次。": "Customers with a confirmed payment in this range, grouped by current membership tier. Each customer is counted once.",
  "沒有資料。": "No data available",
  "讀不到會員資料。": "Unable to load membership data.",
  "銷售趨勢": "Sales Trend",
  "依台北時間的核准日，把不含運費的銷售連成一天一天。": "Approved sales by day in Taipei time, excluding shipping.",
  "需要處理": "Action Alerts",
  "現在工作室要處理的事，不受上面的日期限制。": "Current studio actions. These are not limited to the date range.",
  "最後更新": "Last Updated",
  "資料來源：Google Places API": "Data Source: Google Places API",
  "最後讀取時間": "Last Fetched Time",
  "來源資料時間": "Source Data Time",
  "假日出貨提醒": "Holiday Shipping Notice",
  "未來七天內有國定假日或連續假期。": "A national holiday or consecutive holiday falls within the next seven days.",
  "付款確認後 1–3 個工作日出貨。": "Ships 1–3 working days after payment is confirmed.",
  "若今天確認付款，預計出貨日是": "If payment is confirmed today, estimated shipping is",
  "至": "to",
  "連續假期": "Consecutive holiday",
  "資料來源": "Data Source",
  "行政院人事行政總處 中華民國政府行政機關辦公日曆表": "DGPA Taiwan official work calendar",
  "正在讀取 Google 地圖上的店家資料。": "Loading the shop details from Google Maps.",
  "Google 地圖暫時讀不到，先顯示工作室記下的地址與時間。": "Google Maps could not be read just now. The studio address and hours are still shown.",
  "營業中": "Open",
  "暫停營業": "Temporarily closed",
  "已結束營業": "Permanently closed",
  "這個範圍沒有已核准的銷售。": "No approved sales in this range.",
  "這個範圍沒有訂單。": "No orders in this range.",
  "項鍊分類": "Necklaces",
  "貼紙分類": "Stickers",
  "未分類": "Uncategorized",
  "目前沒有需要處理的事。": "No action needed.",
  "較早的訂單沒有存分類。那些品項暫時用作品現在的分類。": "Older orders did not store a category. Those lines use the category on the piece now.",
  "參考匯率更新中": "Updating the reference rate",
  "參考匯率沒有更新。": "The reference rate could not be updated.",
  "參考匯率沒有更新，資料可能不是最新的。": "The reference rate could not be updated. This data may not be the latest.",
  "，穿搭": ", worn",
  "件": "pieces",
  "存貨": "Stock",
  "材質": "Materials",
  "帳號": "Account",
  "搜尋": "Search",
  "電話": "Phone",
  "顧客": "Customer",
  "細節": "Details",
  "顏色": "Color",
  "作品": "Piece",
  "通知": "Note",
  "確認信": "Confirmation",
  "說明": "Description",
  "免運": "Free shipping",
  "現在": "Now",
  "登出": "Log out",
  "分類": "Category",
  "數量": "Quantity",
  "合計": "Total",
  "高級": "Premium",
  "角色": "Role",
  "名稱": "Name",
  "運費": "Shipping",
  "下架": "Unlist",
  "戶名": "Account name",
  "銀行": "Bank",
  "小計": "Subtotal",
  "帳戶": "Account",
  "儲存": "Save",
  "製作": "Made",
  "照片": "Photo",
  "長度": "Length",
  "編輯": "Edit",
  "售完": "Sold out",
  "核准": "Approve",
  "系列": "Collection",
  "運送": "Shipping",
  "尚無": "None yet",
  "送出": "Send",
  "密碼": "Password",
  "價格": "Price",
  "可賣": "In stock",
  "上架": "List",
  "精選": "Featured",
  "組數": "Set",
  "保養": "Care",
  "姓名": "Name",
  "信件": "Letter",
  "註冊": "Register",
  "時間": "Time",
  "上傳": "Upload",
  "看貝殼": "See the shells",
  "上一張": "Previous",
  "新商品": "New piece",
  "不連結": "No link",
  "購物袋": "Bag",
  "管理者": "Admin",
  "最高管理者": "Super Admin",
  "重新整理": "Refresh",
  "匯出訂單": "Export orders",
  "匯出 CSV": "Export CSV",
  "全部": "All",
  "操作紀錄": "Activity log",
  "操作": "Action",
  "對象": "Target",
  "我的訂單": "My orders",
  "匯款": "Payment",
  "已確認匯款": "Payment confirmed",
  "尚未確認匯款": "Payment not confirmed",
  "售出件數": "Products Sold",
  "已核准訂單裡的商品數量加總。沒有訂單時是 0。": "Total quantity in approved orders. It is 0 when there are none.",
  "依訂單建立日，看這個範圍裡待審核、已核准、訂單紀錄的數量和比例。": "Counts and shares of pending, approved, and recorded orders by the date they were created.",
  "區間超過 90 天，依月份加總。金額不含運費。": "More than 90 days, totaled by month. Shipping is not included.",
  "區間超過 31 天，依週加總。金額不含運費。": "More than 31 days, totaled by week. Shipping is not included.",
  "還沒有訂單。": "No orders yet.",
  "還沒有操作紀錄。執行 profiles.sql 之後，新的操作才會記在這裡。": "No activity yet. New actions are recorded after profiles.sql is run.",
  "存貨不夠，訂單沒有送出。": "There isn't enough stock, so the order was not sent.",
  "有一件不能下單。請回購物袋再確認。": "One piece can't be ordered. Check the bag and try again.",
  "新增商品": "Product created",
  "修改商品": "Product updated",
  "下架商品": "Product removed",
  "更新存貨": "Inventory updated",
  "建立訂單": "Order created",
  "確認匯款": "Payment confirmed",
  "核准訂單": "Order approved",
  "確認信已手動確認寄出": "Confirmation marked as sent",
  "完成訂單": "Order completed",
  "變更角色": "Role updated",
  "送出管理者申請": "Administrator application submitted",
  "核准管理者申請": "Administrator application approved",
  "拒絕管理者申請": "Administrator application rejected",
  "之前": "Before",
  "之後": "After",
  "結果": "Result",
  "Gmail 手動寄送": "Sent manually in Gmail",
  "管理者手動確認，不是 API 驗證": "Admin confirmed by hand, not verified by API",
  "前後與結果": "Before, after, and result",
  "申請成為管理者": "Apply to be an administrator",
  "申請成為內容編輯": "Apply to be a Content Editor",
  "申請角色": "Apply for a role",
  "申請的角色": "Requested role",
  "可以申請成為內容編輯或管理者。送出後仍是顧客，直到最高管理者核准。被拒絕後可以再申請。": "You can apply to be a Content Editor or an administrator. You stay a customer until Super Admin approves. After a rejection, you can apply again.",
  "送出後仍是顧客，直到最高管理者核准。被拒絕後可以再申請。": "You stay a customer until Super Admin approves. After a rejection, you can apply again.",
  "申請審核中。你現在仍是顧客。": "Your application is waiting for review. You are still a customer.",
  "上次申請沒有通過。可以再送一次。": "The last application was not approved. You can apply again.",
  "送出申請": "Send application",
  "申請已送出。你現在仍是顧客。": "Application sent. You are still a customer.",
  "申請沒有送出。": "The application was not sent.",
  "讀不到申請。": "Could not load applications.",
  "管理者申請": "Administrator applications",
  "角色申請": "Role applications",
  "只有最高管理者可以核准或拒絕。核准後申請人會變成所申請的角色。拒絕後角色不變。": "Only Super Admin can approve or reject. Approval gives the applicant the requested role. Rejection leaves the role unchanged.",
  "只有最高管理者可以核准或拒絕。核准後申請人會變成管理者。拒絕後角色不變。": "Only Super Admin can approve or reject. Approval makes the applicant an administrator. Rejection leaves the role unchanged.",
  "目前沒有角色申請。": "There are no role applications.",
  "目前沒有管理者申請。": "There are no administrator applications.",
  "申請人": "Applicant",
  "狀態": "Status",
  "審核": "Review",
  "拒絕": "Reject",
  "已拒絕": "Rejected",
  "已核准這筆申請。": "This application was approved.",
  "已拒絕這筆申請。": "This application was rejected.",
  "沒有審核成。": "The review did not go through.",
  "審核結果不對。": "That review decision is not valid.",
  "申請資料表還沒建立。請先在 Supabase 執行 profiles.sql。": "The application table is not set up yet. Run profiles.sql in Supabase first.",
  "只有顧客可以申請成為管理者。": "Only customers can apply to be an administrator.",
  "只有顧客可以申請角色。": "Only customers can apply for a role.",
  "申請的角色不對。": "That requested role is not valid.",
  "已經有一筆待審核的申請。": "An application is already waiting for review.",
  "只有最高管理者可以審核申請。": "Only Super Admin can review applications.",
  "這筆申請已經不是待審核。": "This application is no longer pending.",
  "申請人已經不是顧客。": "The applicant is no longer a customer.",
  "請先登入。": "Please log in first.",
  "這個帳號不能做這件事。": "This account cannot do that.",
  "下一張": "Next",
  "讀取中。": "Loading.",
  "增加數量": "Increase quantity",
  "開啟選單": "Open menu",
  "三張貼紙": "Three stickers",
  "少量製作": "Made in a small batch",
  "跳至內文": "Skip to content",
  "查看全部": "See all",
  "沒有訂單": "No orders",
  "排序作品": "Sort pieces",
  "送出中。": "Sending.",
  "付款方式": "Payment",
  "核准訂單": "Approve orders",
  "連結作品": "Linked piece",
  "這張穿搭": "This outfit",
  "購買紀錄": "Purchases",
  "一般顧客": "Customer",
  "減少數量": "Decrease quantity",
  "關閉註冊": "Close register",
  "電子郵件": "Email",
  "一般會員": "Member",
  "建立時間": "Created",
  "關閉登入": "Close login",
  "搜尋作品": "Search pieces",
  "會員等級": "Member tier",
  "顧客編號": "Customer number",
  "關閉選單": "Close menu",
  "關閉搜尋": "Close search",
  "沒有資料": "Nothing here",
  "寄完成通知": "Send the completion note",
  "開啟 Gmail 寄送確認信": "Open Gmail to Send Confirmation",
  "已寄出，放入訂單紀錄": "Confirm Sent & Archive",
  "沒有核准。": "Not approved.",
  "沒有改成。": "Nothing changed.",
  "補貨後通知": "Email me when it's back",
  "訂單已送出": "Order sent",
  "待核准訂單": "Orders waiting",
  "已核准訂單": "Approved orders",
  "訂單紀錄": "Order records",
  "完成通知已打開。這筆訂單已放進訂單紀錄。": "The completion note is open. This order is now in the order records.",
  "訂單紀錄還沒建立。請先在 Supabase 執行 profiles.sql。": "Order records are not set up yet. Run profiles.sql in Supabase first.",
  "沒有改成訂單紀錄。這筆訂單可能還沒核准。": "It was not moved to the order records. This order may not be approved yet.",
  "連不上 Supabase，沒有改成訂單紀錄。": "Can't reach Supabase, so it was not moved to the order records.",
  "只有管理者可以寄完成通知。": "Only an admin can send the completion note.",
  "只有管理者可以把訂單放進訂單紀錄。": "Only an admin can file an order.",
  "運費：免運": "Shipping: free",
  "關閉購物袋": "Close bag",
  "沒有登入。": "Not signed in.",
  "價格由高到低": "Price, high to low",
  "讀不到訂單。": "Couldn't load orders.",
  "工作室的新品": "New in the studio",
  "價格由低到高": "Price, low to high",
  "仙女與噴水池": "Fairy and fountain",
  "請留下姓名。": "Please leave your name.",
  "讀不到名單。": "Couldn't load the list.",
  "這件已下架。": "This piece is unlisted.",
  "商品沒有上傳。": "The piece was not uploaded.",
  "請填穿搭名稱。": "Please name the outfit.",
  "再輸入一次密碼": "Password again",
  "桌上暫時空著。": "The table is empty for now.",
  "請選一張照片。": "Choose a photo.",
  "價格（NT$）": "Price (NT$)",
  "姓名 / 電話": "Name / phone",
  "訂單沒有送出。": "The order was not sent.",
  "購物袋是空的。": "Your bag is empty.",
  "7-11 店名": "7-Eleven store",
  "輸入店名或地址": "Type a store name or address",
  "請從清單選一間 7-ELEVEN。": "Choose a 7-ELEVEN from the list.",
  "門市清單載入中。": "Loading stores.",
  "門市清單沒有載入。": "The store list didn't load.",
  "沒有這間門市。": "No store matches.",
  "還有更多，請再輸入。": "More stores match. Keep typing.",
  "手工，少量製作": "Handmade, in small batches",
  "沒有完成註冊。": "Registration didn't finish.",
  "穿搭沒有上架。": "The outfit was not published.",
  "仙女在花噴水池旁": "A fairy beside a flower fountain",
  "商品沒有存起來。": "The piece was not saved.",
  "兩次密碼不一樣。": "The two passwords don't match.",
  "顯示": "Show",
  "隱藏": "Hide",
  "忘記密碼": "Forgot password",
  "重設密碼": "Reset password",
  "關閉重設密碼": "Close password reset",
  "密碼符合規則。": "This password meets the rule.",
  "寄重設信": "Send reset email",
  "儲存新密碼": "Save new password",
  "輸入註冊時的電子郵件。如果這個信箱有帳號，會寄重設密碼的信。": "Enter the email you registered with. If that inbox has an account, a reset letter will be sent.",
  "如果這個信箱有帳號，重設密碼的信已經寄出。": "If that inbox has an account, the reset letter has been sent.",
  "請設定新密碼。": "Choose a new password.",
  "重設連結已失效。請再寄一次。": "This reset link is no longer valid. Send another one.",
  "重設信沒有寄出。": "The reset letter was not sent.",
  "密碼沒有改成。": "The password was not changed.",
  "密碼已改好。": "The password is saved.",
  "沒有接上 Supabase，重設信沒有寄出。": "Supabase isn't connected, so the reset letter was not sent.",
  "連不上 Supabase，重設信沒有寄出。": "Can't reach Supabase, so the reset letter was not sent.",
  "沒有接上 Supabase，密碼沒有改成。": "Supabase isn't connected, so the password was not changed.",
  "連不上 Supabase，密碼沒有改成。": "Can't reach Supabase, so the password was not changed.",
  "打開 Gmail": "Open Gmail",
  "存貨沒有存起來。": "The stock was not saved.",
  "高級會員 9 折": "Premium member, 10% off",
  "密碼至少要六個字。": "Use at least six characters.",
  "請選一張穿搭照片。": "Choose an outfit photo.",
  "上架 Outfit": "Publish an outfit",
  "電子郵件 / 地址": "Email / address",
  "會員等級沒有改成。": "The tier was not changed.",
  "沒有這個名字的作品": "No piece with that name",
  "三張一組 不可單賣": "Set of three. Not sold separately.",
  "一般會員，這次免運": "Member, free shipping on this order",
  "這件已到少量上限。": "This piece is at its small-batch limit.",
  "黑色鐵花門的捲草花紋": "Scrollwork on a black iron gate",
  "照片要小於 8MB。": "The photo must be under 8MB.",
  "請留下 Gmail。": "Please leave a Gmail address.",
  "目前沒有待核准的訂單。": "No orders are waiting.",
  "請留下有效的電子郵件。": "Please leave a valid email.",
  "高級會員，9 折、免運": "Premium member, 10% off and free shipping",
  "BiJulia 補貨通知": "BiJulia restock note",
  "註冊 — BiJulia": "Register — BiJulia",
  "帳戶 — BiJulia": "Account — BiJulia",
  "BiJulia 訂單完成": "BiJulia order complete",
  "核准訂單 — BiJulia": "Approve orders — BiJulia",
  "試試玫瑰、珍珠、蕾絲或貝殼。": "Try rose, pearl, lace, or shell.",
  "你是一般顧客，沒有會員優惠。": "You are a customer, with no member perk.",
  "存貨要是 0 或更大的整數。": "Stock must be a whole number, 0 or more.",
  "補貨後請寄到這個 Gmail。": "Please write to this Gmail when it's back.",
  "姓名和 7-11 店名都要填。": "Name and 7-Eleven store are both required.",
  "新的項鍊上架、消息，或新活動。": "New necklaces, news, or a new gathering.",
  "已改成一般顧客。沒有會員優惠。": "Now a customer. No member perk.",
  "沒有戴的時候，把項鍊放回鏈袋裡。": "When you're not wearing it, put the necklace back in its bag.",
  "電話要是 09 開頭的十個數字。": "The phone number must be 10 digits starting with 09.",
  "現在沒有管理者登入，所以沒有訂單。": "No admin is signed in, so there are no orders.",
  "你的 BiJulia 訂單已經完成。": "Your BiJulia order is complete.",
  "一條項鍊或一枚貝殼，可以先放在這裡。": "A necklace or a shell can wait here.",
  "沒有接上 Supabase，無法登入。": "Supabase isn't connected, so login isn't available.",
  "四組飾品，以及從同一批圖印成的貝殼貼紙。": "Four groups of jewelry, and shell stickers printed from the same drawings.",
  "已改成高級會員。作品 9 折，而且免運。": "Now a premium member. 10% off, and free shipping.",
  "你是一般會員。在社群分享商品後，下次免運。": "You are a member. After sharing a piece, the next order ships free.",
  "這是你自己的帳戶。角色是顧客。": "This is your account. Your role is customer. ",
  "這裡不會列出其他人。": "No one else is listed here.",
  "登入身分：": "Signed in as ",
  "，管理者。": ", Administrator.",
  "，最高管理者。": ", Super Admin.",
  "只有最高管理者可以改角色。": "Only the Super Admin can change roles.",
  "只有最高管理者可以改角色。顧客可以改成內容編輯或管理者。管理者不能改角色，也不能變成最高管理者。": "Only the Super Admin can change roles. A customer can be made a Content Editor or an Administrator. An Administrator cannot change roles or become Super Admin.",
  "，內容編輯。": ", Content Editor.",
  "你是內容編輯，負責 Outfit，也可以買東西。不能改商品、存貨或別人的訂單，也不能看總覽或其他人的資料。": "You are a Content Editor. You handle Outfits, and you can buy. You cannot change pieces, stock, or anyone else's orders, and you cannot see the dashboard or anyone else's records.",
  "已改成內容編輯。負責 Outfit，也可以買東西，不能管商品和別人的訂單。": "Now a Content Editor. They handle Outfits and can buy. They cannot manage pieces or anyone else's orders.",
  "內容編輯和管理者可以加穿搭照。上架後會出現在 Outfit。": "A Content Editor or an admin can add an outfit photo. Once listed, it appears in Outfits.",
  "只有內容編輯或管理者可以上架穿搭。": "Only a Content Editor or an admin can publish outfits.",
  "這個帳號不能下單。": "This account cannot place an order.",
  "你是管理者，可以處理訂單和商品。不能改別人的角色。": "You are an Administrator. You can handle orders and pieces. You cannot change anyone's role.",
  "已改成管理者。可以核准訂單和改商品，不能改角色。": "Now an Administrator. They can approve orders and edit pieces, and cannot change roles.",
  "已改回顧客。不能進入後台。": "Now a customer again. They cannot open the studio.",
  "角色沒有改成。": "The role was not changed.",
  "角色沒有改成。請先在 Supabase 執行 profiles.sql。": "The role was not changed. Run profiles.sql in Supabase first.",
  " 註冊後就是管理者。不會寄信給賣家。核准訂單後會打開 Gmail 確認信。寄出後再手動放進訂單紀錄。": " registers as the admin. Nothing is emailed to the seller. After approval, Gmail opens with the confirmation. File the order after the letter is sent.",
  "沒有接上 Supabase，帳號沒有建立。": "Supabase isn't connected, so the account was not created.",
  "沒有接上 Supabase，沒有讀取名單。": "Supabase isn't connected, so the list was not loaded.",
  "沒有接上 Supabase，訂單沒有送出。": "Supabase isn't connected, so the order was not sent.",
  "你要的那一件也許換了名字，或是路徑打錯了。": "That piece may have a new name, or the path is wrong.",
  "沒有接上 Supabase，訂單沒有核准。": "Supabase isn't connected, so the order was not approved.",
  "已改成一般會員。在社群分享商品後，下次免運。": "Now a member. After sharing a piece, the next order ships free.",
  "請填名稱、價格和存貨。價格和存貨都要是整數。": "Please fill in name, price, and stock. Price and stock must be whole numbers.",
  "中文名稱": "Chinese name",
  "英文名稱": "English name",
  "中文說明": "Chinese description",
  "英文說明": "English description",
  "寫其中一種語言，另一種會自動翻譯。翻譯後可以再改。": "Write in either language. The other side translates on its own. You can edit the translation.",
  "翻譯中。": "Translating.",
  "翻譯沒有完成，可以自己填另一種語言。": "The translation did not finish. You can fill in the other language yourself.",
  "請匯款到工作室的銀行帳戶。這個頁面不會扣款。": "Transfer the payment to the studio's bank account. This page does not charge you.",
  "請先匯款。管理者在後台核准後，這筆訂單才成立。": "Transfer first. The order is confirmed when an admin approves it.",
  "已註冊並登入。不用驗證信箱，也不用等管理者核准。": "Registered and signed in. No email confirmation, and no wait for admin approval.",
  "你是高級會員。買過三次，作品 9 折，而且免運。": "You are a premium member. Three purchases, 10% off, and free shipping.",
  "謝謝。在訂閱名單接上之前，這個地址只留在這台瀏覽器裡。": "Thank you. Until the mailing list is connected, this address stays only in this browser.",
  "Gmail 已打開。請按寄出，補貨後才會寄到這個地址。": "Gmail is open. Press send, and the note goes out when the piece is back.",
  "這件目前沒有存貨。留下 Gmail，補貨後會寄信通知。": "This piece is out of stock. Leave a Gmail address and you'll be emailed when it's back.",
  "只有管理者可以加穿搭照。上架後會出現在 Outfit。": "Only an admin can add outfit photos. Once published, they appear in Outfits.",
  "帳號已記下，但這個專案仍要求驗證信，所以現在還不能登入。": "The account was saved, but this project still requires a confirmation email, so you can't sign in yet.",
  "訂單已核准。Gmail 已打開。請寄出確認信後，再按「已寄出，放入訂單紀錄」。打開 Gmail 不代表已經寄出。": "The order is approved. Gmail is open. After you send the confirmation, press Confirm Sent & Archive. Opening Gmail does not mean the letter was sent.",
  "訂單已核准。這筆訂單留在已核准。請打開 Gmail 寄確認信，寄出後再放入訂單紀錄。": "The order is approved and stays under approved orders. Open Gmail to send the confirmation, then file the order after it is sent.",
  "Gmail 已打開。請按寄出。打開 Gmail 不代表已經寄出，訂單仍留在已核准。": "Gmail is open. Press send. Opening Gmail does not mean the letter was sent, so the order stays approved.",
  "已手動確認寄出。這筆訂單已放進訂單紀錄。這不是 API 驗證寄送成功。": "Marked as sent by hand. This order is now in the order records. This is not API verification that the letter was sent.",
  "這筆訂單還沒核准，沒有打開 Gmail。": "This order is not approved, so Gmail was not opened.",
  "顧客沒有 Gmail，沒有打開確認信。": "The customer has no Gmail, so the confirmation was not opened.",
  "這是一間小工作室。需要人回答的時候，請到 Instagram 私訊。": "This is a small studio. When you need a person, send an Instagram message.",
  "改數量後按儲存。0 就是售完。貼紙要分顏色填。按編輯，作品會出現在下面的新商品，可以改完再儲存。下架後商店不再顯示。": "Change the quantity, then press Save. 0 means sold out. Fill stickers by color. Press Edit and the piece appears in the new-piece form below, ready to save. Once unlisted, it leaves the shop.",
  "直接改會員等級。一般顧客沒有優惠。一般會員是在社群分享商品後，下次免運。買過三次會變成高級，作品 9 折，而且免運。": "Change the tier here. Customers have no perk. Members get free shipping on the next order after sharing a piece. Three purchases become Premium: 10% off, and free shipping.",
  "這筆訂單在後台等管理者核准。沒有寄信給賣家。請先匯款到工作室帳戶，核准後才成立，並由工作室寄確認信到你的 Gmail。": "This order is waiting for an admin. Nothing was emailed to the studio. Transfer to the studio account first. It is confirmed after approval, and the studio sends a confirmation to your Gmail.",
  "未穿過的項鍊可在 7 天內退回，請放回原來的袋子。貼紙只有完全未使用才能退。寄回之前請先到 Instagram 私訊告訴我們。": "Unworn necklaces can come back within 7 days, in the original bag. Stickers can be returned only if they are completely unused. Send an Instagram message before you post them back.",
  "姓名、電話、Gmail 和 7-11 店名都要填。送出後訂單進到後台，不會寄信給賣家。管理者核准後，會由工作室寄確認信到這個 Gmail。": "Name, phone, Gmail, and the 7-Eleven store are all required. After you send it, the order goes to the studio. Nothing is emailed to the seller. After approval, the studio sends a confirmation to this Gmail.",
  "尚未接上 BiJulia 的 Supabase。需要環境變數 SUPABASE_URL 與 SUPABASE_ANON_KEY。這個畫面沒有讀取或寫入任何帳號。": "BiJulia's Supabase is not connected. It needs SUPABASE_URL and SUPABASE_ANON_KEY. This screen does not read or write any account.",
  "請填寫 Request an order。付款是匯款到工作室銀行帳戶。送出後訂單進到後台，管理者核准才成立，並由工作室寄確認信到你的 Gmail。這個頁面不會扣款，也不會寄信給賣家。": "Fill in Request an order. Payment is a transfer to the studio's bank account. After you send it, the order waits for an admin. It is confirmed on approval, and the studio sends a confirmation to your Gmail. This page does not charge you, and it does not email the seller.",
  "顧客註冊後就是顧客，不用驗證信箱，也不用核准帳號。管理者只核准訂單，也可以調整會員等級、修改存貨，以及上傳新商品。一般顧客沒有會員優惠。一般會員在社群分享商品後，下次免運。高級會員是買過三次的客人，作品 9 折，而且免運。": "A person who registers is a customer right away, with no email confirmation and no account approval. An admin only approves orders, and can also change member tiers, edit stock, and upload new pieces. Customers have no member perk. Members get free shipping on the next order after sharing a piece. Premium members have bought three times: 10% off, and free shipping.",
  "顧客註冊後就是顧客，不用驗證信箱，也不用核准帳號。管理者只核准訂單。待核准的訂單列在下面，核准後才成立。接著打開 Gmail 寄確認信。確認已寄出後，再手動放進訂單紀錄。顧客名單裡可以直接改會員等級。下面也可以改存貨，或上傳一張照片加上新商品。不會寄信給賣家。": "A person who registers is a customer right away, with no email confirmation and no account approval. An admin only approves orders. Orders waiting are listed below. An order is confirmed after approval. Then Gmail opens so the confirmation can be sent. After it is sent, file the order by hand. Member tiers can be changed in the customer list. Stock can be edited below, or a photo can be uploaded as a new piece. Nothing is emailed to the seller.",
  "已登入。註冊後就是顧客，不用驗證信箱，也不用等管理者核准。": "Signed in. After registering you are a customer, with no email confirmation and no wait for admin approval.",
  "沒有完成。請再試一次。": "That didn't finish. Please try again.",
  "電子郵件或密碼不對。": "The email or password is wrong.",
  "只有管理者可以核准。": "Only an admin can approve.",
  "只有管理者可以改存貨。": "Only an admin can change stock.",
  "只有管理者可以改商品。": "Only an admin can edit pieces.",
  "寄信太頻繁，請稍後再試。": "Too many emails. Please try again in a moment.",
  "只有管理者可以核准訂單。": "Only an admin can approve orders.",
  "只有管理者可以讀取訂單。": "Only an admin can read orders.",
  "只有管理者可以上傳商品。": "Only an admin can upload pieces.",
  "只有管理者可以上架穿搭。": "Only an admin can publish outfits.",
  "連不上 Supabase。": "Can't reach Supabase.",
  "只有管理者可以調整會員等級。": "Only an admin can change member tiers.",
  "請先到信箱完成驗證，再登入。": "Confirm the email first, then sign in.",
  "沒有接上 Supabase。": "Supabase isn't connected.",
  "這個帳號不能讀取其他人的資料。": "This account can't read other people's records.",
  "連不上 Supabase，沒有登入。": "Can't reach Supabase, so you are not signed in.",
  "沒有核准。這筆帳號可能已經不是待核准。": "Not approved. This account may no longer be waiting.",
  "沒有核准。這筆訂單可能已經不是待核准。": "Not approved. This order may no longer be waiting.",
  "連不上 Supabase，沒有讀取名單。": "Can't reach Supabase, so the list was not loaded.",
  "連不上 Supabase，沒有讀取訂單。": "Can't reach Supabase, so the orders were not loaded.",
  "連不上 Supabase，訂單沒有送出。": "Can't reach Supabase, so the order was not sent.",
  "連不上 Supabase，訂單沒有核准。": "Can't reach Supabase, so the order was not approved.",
  "連不上 Supabase，帳號沒有建立。": "Can't reach Supabase, so the account was not created.",
  "連不上 Supabase，角色沒有變更。": "Can't reach Supabase, so the role was not changed.",
  "連不上 Supabase，會員等級沒有改成。": "Can't reach Supabase, so the tier was not changed.",
  "這個電子郵件已經有密碼。請用原來的密碼登入。": "This email already has a password. Sign in with the original password.",
  "沒有接上 Supabase，會員等級沒有改成。": "Supabase isn't connected, so the tier was not changed.",
  "下架欄位還沒建立。請先在 Supabase 執行 profiles.sql。": "The unlist column doesn't exist yet. Run profiles.sql in Supabase first.",
  "穿搭資料表還沒建立。請先在 Supabase 執行 profiles.sql。": "The outfit table doesn't exist yet. Run profiles.sql in Supabase first.",
  "存貨資料表還沒建立。請先在 Supabase 執行 profiles.sql。": "The stock table doesn't exist yet. Run profiles.sql in Supabase first.",
  "會員等級還沒寫進資料庫。請先在 Supabase 執行 profiles.sql。": "Member tiers aren't in the database yet. Run profiles.sql in Supabase first.",
  "讀不到訂單或帳戶資料表。請先在 BiJulia 的 Supabase 執行資料表設定。": "The order or account table can't be read. Run the table setup in BiJulia's Supabase first.",
  "中國信託富錦分行（2134）": "CTBC Fujin Branch (2134)",
  "台北市中正區同安街73巷10號": "No. 10, Lane 73, Tong'an Street, Zhongzheng District, Taipei",
  "14:00–20:00，週二公休": "14:00–20:00, closed Tuesdays",
};

const productEn = {
  "lace-butterfly-choker": {
    length: "Choker",
    materials: "Pale blue lace, an openwork silver butterfly, green beads",
    description: "A pale blue lace choker with an openwork butterfly at the center and three green beads below.",
    details: "The lace sits at the base of the neck. The butterfly hangs in the center, with a short row of green beads under it.",
  },
  "button-lace-choker": {
    length: "Choker",
    materials: "Pale blue lace, metal rings, buttons, and shell discs",
    description: "Pale blue lace, with buttons and shell discs hanging from small rings.",
    details: "Each charm is tied to the edge of the lace and moves when you turn your head. The buttons and shells have slightly different weights. They are meant to rest against the neck that way.",
  },
  "ivory-lace-cross": {
    length: "Choker",
    materials: "Ivory lace, freshwater pearls, an openwork cross",
    description: "An ivory lace choker with a pearl drop and a small openwork cross.",
    details: "Pearls hang from the edge of the fan-shaped lace. The cross sits just below the lace, at the center of the collarbone.",
  },
  "lace-fan-choker": {
    length: "Choker",
    materials: "Ivory lace, pearls, a fan charm",
    description: "An ivory lace choker with a fan charm at the center and pearls hanging beside it.",
    details: "The lace sits against the neck. The fan falls at the center, and pearls and small shells hang from the edge.",
  },
  "lock-and-key-chain": {
    length: "Long chain",
    materials: "An openwork silver chain, a lock and key charm",
    description: "An openwork chain, worn with a lock and key.",
    details: "The links repeat an openwork pattern. The lock and key sit close together, with an even smaller charm under the key.",
  },
  "comb-and-chair-chain": {
    length: "Choker",
    materials: "A silver chain, a comb and chair charm",
    description: "A silver chain, worn with a comb and a chair.",
    details: "The chain sits against the neck. The charms are a small comb and a tiny chair.",
  },
  "button-chain-choker": {
    length: "Choker",
    materials: "Silver rings, shell buttons",
    description: "Shell buttons and black buttons linked by silver rings, worn close to the neck.",
    details: "Each button is held between two rings. Cream shell, a carved black button, and a small clasp are set along the chain.",
  },
  "button-drop-necklace": {
    length: "Long chain",
    materials: "A fine chain, small beads, buttons, and a shell charm",
    description: "Small beads scattered on a long chain, ending in a charm of buttons and shell.",
    details: "The chain is light and can be layered. The drop is a stack of buttons and small shells, with a few loose charms left underneath.",
  },
  "shell-sticker": {
    unit: "A set of three. Not sold separately.",
    materials: "Printed stickers",
    description: "BiJulia's shell, printed as a sticker. Black, mint, or blue. Three for NT$50.",
    details: "Each set is three stickers in the color you choose. They suit a phone, a laptop, or a bottle.",
  },
};

const collectionEn = {
  "rose-garden": "Charms and chains, gathered along a path of gray roses.",
  "lace-ribbons": "Lace chokers, a butterfly, and buttons, worn at the neck.",
  "vintage-treasures": "A lock, a key, a comb, a chair, and button drops — small old things worn close.",
  "pearl-collection": "Black, cream, and silver shell discs, strung into a choker.",
  "shell-stickers": "A set of three. Not sold separately.",
};

const originalProducts = Object.fromEntries(products.map((item) => [item.slug, item]));
const originalCollections = Object.fromEntries(collections.map((item) => [item.slug, item]));
const keepRaw = new Set(["高級", "一般會員", "一般顧客"]);

export function t(zh) {
  if (lang !== "en" || zh == null) return zh;
  return Object.prototype.hasOwnProperty.call(en, zh) ? en[zh] : zh;
}

export function tx(zh, english) {
  return lang === "en" ? english : zh;
}

export function setLang(next) {
  lang = next === "en" ? "en" : "zh";
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch (error) {
    /* the choice still applies on this page */
  }
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang === "en" ? "en" : "zh-Hant";
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute("content", lang === "en" ? enMeta : zhMeta);
}

export function productEnglishCopy(slug) {
  return productEn[slug] || null;
}

export function productCopy(product) {
  if (!product) return product;
  const next = { ...product };
  if (lang === "en") {
    if (product.nameEn) next.name = product.nameEn;
    const extra = productEn[product.slug];
    const base = originalProducts[product.slug];
    if (product.descriptionEn) next.description = product.descriptionEn;
    if (extra) {
      for (const key of ["length", "materials", "description", "details", "unit"]) {
        if (!extra[key]) continue;
        if (key === "description" && next.description !== product.description) continue;
        if (key === "description" && product.descriptionEn) continue;
        if (key === "description" && base && product.description !== base.description) continue;
        next[key] = extra[key];
      }
    }
    return next;
  }
  if (product.nameZh) next.name = product.nameZh;
  if (product.descriptionZh) next.description = product.descriptionZh;
  return next;
}

export function collectionCopy(collection) {
  if (!collection || lang !== "en") return collection;
  const blurb = collectionEn[collection.slug];
  if (!blurb) return collection;
  const base = originalCollections[collection.slug];
  if (base && collection.blurb !== base.blurb) return collection;
  return { ...collection, blurb };
}

export function pieceCount(n) {
  if (lang !== "en") return `${n} 件`;
  return `${n} ${n === 1 ? "piece" : "pieces"}`;
}

export function bagLabel(n) {
  if (lang !== "en") return n ? `購物袋，${n} 件` : "購物袋";
  if (!n) return "Bag";
  return `Bag, ${n} ${n === 1 ? "piece" : "pieces"}`;
}

export function shippingRemain(amount) {
  return lang === "en" ? `Add ${amount} for free shipping` : `再加 ${amount} 即可免運`;
}

export function shippingStory(kind, free, fee) {
  if (lang !== "en") {
    if (kind === "care") {
      return `滿 ${free} 免運。未滿則運費 ${fee}。一般顧客沒有會員優惠。一般會員在社群分享商品後，下次免運。高級會員是買過三次的客人，作品 9 折，而且免運。項鍊裝在麻布袋裡，5–8 天內寄出。貼紙放進封套，多半 3 天內寄出。`;
    }
    return `滿 ${free} 免運。未滿則運費 ${fee}。一般顧客沒有會員優惠。一般會員在社群分享商品後，下次免運。高級會員是買過三次的客人，作品 9 折，而且免運。項鍊於 5–8 天內從工作室寄出。貼紙多半 3 天內寄出。`;
  }
  const shared = `Free shipping over ${free}. Under that, shipping is ${fee}. Customers have no member perk. Members get free shipping on the next order after sharing a piece. Premium members have bought three times: 10% off, and free shipping.`;
  if (kind === "care") return `${shared} Necklaces leave the studio in a linen bag within 5–8 days. Stickers go out in an envelope, usually within 3 days.`;
  return `${shared} Necklaces leave the studio within 5–8 days. Stickers usually go out within 3 days.`;
}

export function shouldKeepRaw(value) {
  return keepRaw.has(value);
}
