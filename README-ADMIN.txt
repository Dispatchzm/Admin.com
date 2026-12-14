DISPATCH ADMIN PANEL - SEPARATE WEBSITE
=======================================

This is its own website, separate from the public Dispatch site. Upload it to
its OWN GitHub repository so it has its own address.

1. UPLOAD
   - GitHub > New repository (example name: dispatch-admin).
   - Unzip this file. Upload EVERYTHING inside, including the "images" folder.
   - Settings > Pages > Deploy from a branch > main > / (root) > Save.
   - Your admin address: https://YOUR-USERNAME.github.io/dispatch-admin/
     (Bookmark it. Do not link to it from the public site.)

2. FIREBASE (same project as the public site, already set up in firebase-config.js)
   - Authentication > Settings > Authorized domains: YOUR-USERNAME.github.io
     is already there from the public site, so nothing more is needed.
   - Firestore > Rules: delete everything and paste the rules below, Publish.

        rules_version = '2';
        service cloud.firestore {
          match /databases/{database}/documents {
            function signedIn() { return request.auth != null; }
            function isAdmin() { return signedIn() && exists(/databases/$(database)/documents/admins/$(request.auth.uid)); }
            function autoOn() { return get(/databases/$(database)/documents/meta/settings).data.autoUpload == true; }
            function shortText(v, n) { return v is string && v.size() <= n; }
            function goodLoad() {
              let d = request.resource.data;
              return d.keys().hasOnly(['region','cargo','tonnes','truck','from','to','payment','totalLoads','rate','note','status','posted','source','agentFlags'])
                && d.source == 'public-form'
                && d.region in ['local','outside']
                && d.status in ['Draft','Active']
                && (d.status == 'Draft' || autoOn())
                && shortText(d.cargo, 80) && d.cargo.size() > 0
                && shortText(d.from, 80) && d.from.size() > 0
                && shortText(d.to, 80) && d.to.size() > 0
                && shortText(d.rate, 60) && (d.status == 'Draft' || d.rate.size() > 0)
                && shortText(d.tonnes, 20) && shortText(d.truck, 60) && shortText(d.payment, 40)
                && shortText(d.totalLoads, 40) && shortText(d.note, 300) && shortText(d.posted, 10)
                && d.agentFlags is list && d.agentFlags.size() <= 10;
            }
            function goodContact() {
              let d = request.resource.data;
              return d.keys().hasOnly(['loadId','name','phone','email','kind','raw','source'])
                && d.source == 'public-form'
                && shortText(d.name, 80) && shortText(d.phone, 30) && shortText(d.email, 80)
                && shortText(d.kind, 20) && shortText(d.raw, 2500) && shortText(d.loadId, 40);
            }
            match /admins/{uid} { allow read: if signedIn() && request.auth.uid == uid; allow write: if false; }
            match /users/{uid} { allow read, write: if signedIn() && request.auth.uid == uid; allow read: if isAdmin(); }
            match /loads/{id} { allow read: if signedIn(); allow create: if isAdmin() || goodLoad(); allow update, delete: if isAdmin(); }
            match /loadContacts/{id} { allow read: if isAdmin(); allow create: if isAdmin() || goodContact(); allow update, delete: if isAdmin(); }
            match /trucks/{id}  { allow read: if signedIn(); allow write: if isAdmin(); }
            match /news/{id}    { allow read: if resource.data.status == 'Published' || isAdmin(); allow write: if isAdmin(); }
            match /revenue/{id} { allow read, write: if isAdmin(); }
            match /meta/{id}    { allow read: if true; allow write: if isAdmin(); }
          }
        }

3. MAKE YOURSELF THE ADMIN (one time)
   - Open the admin address and sign in with an account you created on the main
     site. It will say "not an administrator yet" and show your User ID.
   - Firebase console > Firestore Database > Start collection:
       Collection ID: admins   Document ID: your User ID (exactly)
       Field: role = owner      Save. Refresh the admin page.

4. IMPORT YOUR CURRENT DATA (one time)
   Admin > Settings > "Import current website data". After this the public
   website reads loads, trucks and news from the database, and everything you
   change in the admin goes live straight away.

5. OPTIONAL: open admin-config.js and put your public website address in
   SITE_URL so the admin shows a "View website" link.

DAILY USE
   Create / Edit / Delete on each page. "Draft" (loads, news) or "Hidden"
   (trucks) keeps an item off the website. Revenue > Record Revenue after you
   are paid. Settings > Download backup saves a copy of everything.

Preview with fake data (nothing is saved): add  ?demo=1  to the address.

LOADS AGENT (admin > Loads Agent)
   - DROP RAW INFO: paste WhatsApp messages or notes (one or many loads). The agent
     picks out cargo, tonnes, from, to, rate, payment terms, truck type, contact
     name and phone, and decides Local or Outside. Phone numbers are kept private
     (never shown on the public site). Chat that is not a load is ignored.
   - ADD LOAD FORM: what shippers send on the Add Load page goes through the same
     checks and lands in the same "Awaiting your review" list (and can still be sent
     on WhatsApp too).
   - REVIEW: open Loads Agent, check the card, tap Publish (or Edit first).
   - AUTO UPLOAD switch (top of the Loads Agent page): OFF = everything waits as a
     draft. ON = clean loads go live straight away, even when you are offline.
     Loads the agent is unsure about (no rate, route unclear, web links, spam) ALWAYS
     stay as drafts. Turn it OFF if you ever see junk arriving.
   - The agent is a careful rule-based reader, not an AI. It is good with common
     formats; when unsure it flags the load instead of guessing silently.

BULK OPERATIONS (Local Loads, Outside Loads, Trucks Source, News, Revenue, Loads Agent queue)
   - Tick the box on any row, or the box in the table heading to tick every row on the page.
     When a page is fully ticked, tap "Select all N" to include every page.
   - A dark bar appears: pick a new status and tap Apply, or tap Delete.
       Loads: Available / Pending / Taken / Draft (hidden from the website)
       Trucks: Available / Trucks wanted / On route / Unavailable / Hidden
       News: Published / Draft          Revenue: Delete only
   - Searching or filtering only ever affects the rows you can see: rows hidden by a
     filter are never changed. Big changes (more than 10) and every Delete ask first.
   - Load status words: Available = live on the website, Taken = closed,
     Pending = assigned, Draft = hidden.

USERS TAB (admin > Users)
   Shows everyone who has registered: name, phone, email, role and date joined, with
   quick WhatsApp / Email buttons, search, date and role filters, and a "Download list"
   button (a CSV file that opens in Excel). The Home screen shows the total.
   - New sign-ups are saved with all four details automatically.
   - People who registered earlier are completed the next time they visit the website
     while logged in (their real join date is taken from their account). Anyone who
     never comes back stays without an email on the list until they do.
   - Only admins can see this list. Normal users can only read their own record.
   - You need the updated auth.js on your PUBLIC website for new sign-ups to save the
     email and join date (upload it to your main repository).
