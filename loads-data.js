/* =====================================================================
   DISPATCH LOADS - EDIT THIS FILE TO ADD, CHANGE OR REMOVE LOADS
   Both loads-local.html and loads-outside.html (and the booking page)
   read from this one list.

   region      "local" (within toll gates)  or  "outside" (borders)
   status      "Open" (Available)  |  "Assigned"  |  "Closed"
   show        true = visible on the site, false = hidden (kept for later)
   posted      YYYY-MM-DD (used to sort newest first)
   cargo       e.g. "Maize"  (the icon is picked from the word)
   tonnes      e.g. "30"   -> shows "30 Tonnes". Leave "" if not stated
   truck       shown instead of tonnes when tonnes is "" (e.g. "Link / Triaxle")
   from / to   "Lusaka"  or  "Lusaka (Chilanga)" - the bracket shows small under LP/DP
   payment     e.g. "50/50"
   totalLoads  e.g. "4,000 Tonnes"  (optional, leave "" to hide)
   rate        e.g. "K19,000"  or  "K31,000 – K34,000"  or  "$2,300 – $2,500"
   note        small line under the details (optional)
   ===================================================================== */
window.DISPATCH_LOADS = [
  /* ---- Example from the card template (hidden: set show:true to display it) ---- */
  { id:"L16", region:"local", status:"Open", show:false, posted:"2026-12-05",
    cargo:"Maize", tonnes:"30", truck:"", from:"Lusaka", to:"Ndola",
    payment:"50/50", totalLoads:"4,000 Tonnes", rate:"K19,000", note:"" },

  /* ---- Local loads (the first one was already showing on your old page) ---- */
  { id:"L1",  region:"local", status:"Open", show:true,  posted:"2026-11-22", cargo:"Cement", tonnes:"34", truck:"", from:"Ndola", to:"Mpulungu",   payment:"70/30", totalLoads:"", rate:"K25,000", note:"" },
  { id:"L2",  region:"local", status:"Open", show:false, posted:"2026-11-22", cargo:"Cement", tonnes:"34", truck:"", from:"Ndola", to:"Kashikishi", payment:"70/30", totalLoads:"", rate:"K29,000", note:"" },
  { id:"L3",  region:"local", status:"Open", show:false, posted:"2026-11-22", cargo:"Cement", tonnes:"34", truck:"", from:"Ndola", to:"Mansa",      payment:"70/30", totalLoads:"", rate:"K18,000", note:"" },
  { id:"L4",  region:"local", status:"Open", show:false, posted:"2026-11-22", cargo:"Cement", tonnes:"30", truck:"", from:"Ndola", to:"Kashikishi", payment:"70/30", totalLoads:"", rate:"K25,000", note:"" },
  { id:"L5",  region:"local", status:"Open", show:false, posted:"2026-11-22", cargo:"Cement", tonnes:"30", truck:"", from:"Ndola", to:"Mansa",      payment:"70/30", totalLoads:"", rate:"K16,000", note:"" },
  { id:"L6",  region:"local", status:"Open", show:false, posted:"2026-11-22", cargo:"Tiles", tonnes:"", truck:"Not stated", from:"Lusaka (Macopolo Tiles)", to:"Kasama",  payment:"70/30", totalLoads:"", rate:"K31,000", note:"Less K1,000 commission · Urgent, confirmed" },
  { id:"L7",  region:"local", status:"Open", show:false, posted:"2026-11-22", cargo:"Tiles", tonnes:"30", truck:"", from:"Lusaka", to:"Nakonde",  payment:"70/30", totalLoads:"", rate:"K30,000", note:"Less K1,000 commission · Urgent, confirmed" },
  { id:"L8",  region:"local", status:"Open", show:false, posted:"2026-11-22", cargo:"Solar panels", tonnes:"", truck:"1 Triaxle", from:"Lusaka", to:"Luanshya", payment:"70/30", totalLoads:"", rate:"K17,000", note:"Less K1,000 commission · Urgent, confirmed" },
  { id:"L9",  region:"local", status:"Open", show:false, posted:"2026-11-22", cargo:"Drinks (container or dropside)", tonnes:"", truck:"Not stated", from:"Lusaka (Linda area)", to:"Kasama", payment:"70/30", totalLoads:"", rate:"K32,000", note:"Less K1,000 commission · Urgent, confirmed" },
  { id:"L10", region:"local", status:"Open", show:false, posted:"2026-11-22", cargo:"Cement with water tanks", tonnes:"30", truck:"", from:"Lusaka", to:"Chinsali", payment:"90/10", totalLoads:"4 trucks", rate:"K26,000 – K28,000", note:"Triaxle K26,000 · Super Link K28,000 · Less K1,000 commission" },

  /* ---- Outside loads (the first one was already showing on your old page) ---- */
  { id:"L11", region:"outside", status:"Open", show:true,  posted:"2026-11-22", cargo:"Cement", tonnes:"", truck:"Super Link / Semi", from:"Lusaka (Chilanga)", to:"Kasumbalesa", payment:"100%", totalLoads:"", rate:"K31,000 – K34,000", note:"Super Link K34,000 · Semi K31,000 · Less K1,000 commission" },
  { id:"L12", region:"outside", status:"Open", show:false, posted:"2026-11-22", cargo:"Cross border load", tonnes:"", truck:"Link / Triaxle", from:"Balaka (Malawi)", to:"Harare (Zimbabwe)", payment:"", totalLoads:"", rate:"$2,300 – $2,500", note:"Link $2,500 · Triaxle $2,300" },
  { id:"L13", region:"outside", status:"Open", show:false, posted:"2026-11-22", cargo:"Cross border load", tonnes:"", truck:"Link / Triaxle", from:"Mutoko (Zimbabwe)", to:"Lusaka", payment:"", totalLoads:"", rate:"$1,700 – $1,800", note:"Link $1,800 · Triaxle $1,700" },
  { id:"L14", region:"outside", status:"Open", show:false, posted:"2026-11-22", cargo:"Cross border load", tonnes:"", truck:"Tautliner Link", from:"Lusaka", to:"Bulawayo (Zimbabwe)", payment:"", totalLoads:"", rate:"$2,600", note:"" },
  { id:"L15", region:"outside", status:"Open", show:false, posted:"2026-11-22", cargo:"Cross border load", tonnes:"", truck:"Triaxle / Link", from:"Lusaka", to:"Harare (Zimbabwe)", payment:"", totalLoads:"", rate:"$2,100 – $2,400", note:"Triaxle $2,100 · Link $2,400" }
];
