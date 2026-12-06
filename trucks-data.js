/* =====================================================================
   DISPATCH TRUCKS - EDIT THIS FILE TO ADD, CHANGE OR REMOVE TRUCKS
   The Truck Sourcing page (search + filters) and every truck category
   page (30 tonne, super link, etc.) read from this one list.

   type     "30t" | "superlink" | "reefer" | "notrailer" | "below30" | "work" | "sale"
   status   "Available" | "Trucks wanted" | "Pending" | "Busy" | "Sold"
   truck    what the truck is, e.g. "30T in Ndola"
   going    where it is going / where it is
   rate     e.g. "To be agreed"
   company  the transport company name, e.g. "ABC Transport".
            Leave "" for an independent owner or if not known.
   ===================================================================== */
window.DISPATCH_TRUCKS = [
  { type:"30t",   status:"Available",     truck:"30T in Ndola",                         going:"Lusaka or along the way",                                                         rate:"To be agreed",      company:"" },
  { type:"30t",   status:"Trucks wanted", truck:"10 trucks needed (30T)",               going:"Load from Chipata to Lusaka",                                                     rate:"To be agreed",      company:"" },
  { type:"30t",   status:"Available",     truck:"2 \u00d7 30T open trailers, Lusaka",   going:"Nakonde or Namibia route",                                                        rate:"To be agreed",      company:"" },
  { type:"30t",   status:"Available",     truck:"30T in Lusaka",                        going:"Mazabuka, Monze, Choma, Kalomo, Zimba, Livingstone, Botswana and South Africa",   rate:"To be agreed",      company:"" },
  { type:"30t",   status:"Available",     truck:"30T pan trailer in Lusaka",            going:"Loads to Copperbelt",                                                             rate:"Updated rates only",company:"" },
  { type:"30t",   status:"Available",     truck:"Empty truck (size not stated)",        going:"Going to Nyimba. Loads today, tonight and tomorrow",                              rate:"To be agreed",      company:"" },
  { type:"30t",   status:"Available",     truck:"2 flat beds (size not stated)",        going:"Loads from Zambia to Johannesburg. Serious owners",                               rate:"To be agreed",      company:"" },
  { type:"30t",   status:"Available",     truck:"20 trucks in Harare",                  going:"Loads to Ndola, Zambia",                                                          rate:"To be agreed",      company:"" },
  { type:"reefer",status:"Available",     truck:"32T reefer in Lusaka",                 going:"South Africa, any load",                                                          rate:"To be agreed",      company:"" },
  { type:"work",  status:"Available",     truck:"Double stance tippers",                going:"For hire in Kabwe and Kapiri Mposhi",                                             rate:"To be agreed",      company:"" }
];
