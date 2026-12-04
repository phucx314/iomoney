/**
 * The names people and banking apps use for each bank and wallet in banks.ts, written without
 * diacritics, in lower case, words separated by single spaces (see `foldText`). Used to find the bank
 * in text read from a picture or pasted. Aliases of three letters or fewer must match a whole word
 * exactly; longer ones also match small reading mistakes. Generic words ("bank", "nam") are never
 * aliases on their own.
 */
export const BANK_ALIASES: Record<string, string[]> = {
  vietcombank: ["vietcombank", "vietcom bank", "vcb", "vcb digibank", "vcbdigibank", "ngoai thuong", "ngoai thuong viet nam"],
  vietinbank: ["vietinbank", "vietin bank", "vietin", "vtb", "ctg", "cong thuong", "cong thuong viet nam", "vietinbank ipay"],
  bidv: ["bidv", "dau tu va phat trien", "dau tu va phat trien viet nam", "bidv smartbanking"],
  agribank: ["agribank", "agri bank", "nong nghiep va phat trien nong thon", "nong nghiep va phat trien", "nong nghiep viet nam"],
  techcombank: ["techcombank", "techcom bank", "tcb", "ky thuong", "ky thuong viet nam"],
  mb: ["mb bank", "mbbank", "mb", "quan doi", "military bank", "mb app"],
  acb: ["acb", "a chau", "asia commercial bank", "acb one"],
  vpbank: ["vpbank", "vp bank", "vpb", "viet nam thinh vuong", "thinh vuong", "vpbank neo"],
  tpbank: ["tpbank", "tp bank", "tpb", "tien phong"],
  sacombank: ["sacombank", "sacom bank", "stb", "sai gon thuong tin"],
  hdbank: ["hdbank", "hd bank", "hdb", "phat trien thanh pho ho chi minh", "phat trien tp ho chi minh", "phat trien tphcm", "phat trien tp hcm"],
  vib: ["vib", "myvib", "quoc te viet nam", "ngan hang quoc te"],
  shb: ["shb", "sai gon ha noi", "saigon hanoi", "sai gon hanoi"],
  seabank: ["seabank", "sea bank", "seab", "dong nam a"],
  ocb: ["ocb", "ocb omni", "phuong dong", "orient commercial"],
  msb: ["msb", "maritime bank", "maritimebank", "hang hai", "hang hai viet nam"],
  eximbank: ["eximbank", "exim bank", "eib", "xuat nhap khau", "xuat nhap khau viet nam"],
  lpbank: ["lpbank", "lp bank", "lpb", "loc phat", "loc phat viet nam", "lienvietpostbank", "lienviet post bank", "lien viet post bank", "lienviet", "buu dien lien viet"],
  namabank: ["nam a bank", "namabank", "nama bank", "ngan hang nam a", "tmcp nam a"],
  bvbank: ["bvbank", "bv bank", "bvb", "ban viet", "viet capital bank", "vietcapital bank", "vietcapitalbank"],
  timo: ["timo", "timo by bvbank", "timo by ban viet", "timo digital bank"],
  cake: ["cake", "cake by vpbank", "ngan hang so cake"],
  momo: ["momo", "vi momo", "mo mo"],
  zalopay: ["zalopay", "zalo pay", "vi zalopay"],
  shopeepay: ["shopeepay", "shopee pay", "vi shopeepay", "airpay"]
};
