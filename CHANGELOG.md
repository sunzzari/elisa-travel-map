# Changelog

Newest entries at the top. Every push to `master` adds one - see [CONTRIBUTING.md](CONTRIBUTING.md).

## 2027-01-01

- **/today works out the date on every visit** - The digest link held the date from when the site was built, so on Dec 28 it could open Dec 27. Her words: "i want the link to the map for the day". It now picks today in the trip's zone each time it is opened.

## 2026-12-30

- `10:05am` **Copy on a map entry copies the place** - Elisa: "the "copy" function is broken on both for the map entries". It copied Notion's Provider / Venue field plus the city, so a train copied as "ÖBB, Salzburg". It now copies the name and street address (the city when there is no address), the same text Open in Maps searches for. When a browser refuses the clipboard, the button now uses the older copy method instead of doing nothing. The one map, so trips and Around Town both change. The Sunzzari app has the same fix in `TripItem.copyText`.

- `9:37am` **Packing page: the 18 new compartments** - Elisa: "i want to assign each item to different compartments" and "Update the app". The pouch menu for a new item offers the master list's 18 compartments, and the filter and group order know them. Liquids, Tech, Staples and Staples Flying can no longer be picked for a new item; trip lists that already use them still group and filter by them.

## 2026-12-29

- `8:50pm` **Visited, the widget-style day list and saving a place onto a day** - Elisa: "the website should get viisted, widget style day list ... the website should have straight to a day" and "for both i want to be able to filter out already visited". Brought over from the Sunzzari app's trip screen. A Visited box on every place row and in the map popup writes only Notion `Visited On` (the picked day once it has come, otherwise today, in the trip's zone), read back before it shows; the row and its pin grey out and the row says "visited Dec 29". Flights, trains, ferries and car rentals have no box. A Visited switch joins the level switches once a place is ticked: off hides visited rows and pins, and the address and the last view remember it. The Trip tab day list now reads like the Travel widget: one list in time order, a time word written once for the assigned places that share it with "possibilities" under it, Reserved in bold and Reserved and Confirmed larger, a key line in place of the tag on each row. A looked-up place can be saved onto a day: the preview has a Day field that starts on the picked day and a Time field; with a day it is saved Assigned (never Confirmed), with none it is Shortlisted as before. `PATCH /api/trip-items/[id]` takes `{ visitedOn }`; `POST /api/trip-items` takes `date` and `time`. The Sunzzari app reads the same rows, so a tick made here shows there.

## 2026-12-28

- **Colour by level; /today opens today** - Elisa: "i also want muse to show a map of all those things with confirmed in a different color than the rest. clickable intearcive map" and "i want us to have the same map to look at". The map's Colour choice gains Level: Reserved and Confirmed pins green, Assigned and Shortlisted grey-blue, with a two-line key in words. The choice now shows on a picked day too (Type and Level; Day only on the whole trip). `/today`, the link in Muse's daily digest for Elisa and Cathy, opens the Trip tab on today's date in the trip's own zone with Colour: Level, framed on that day's own stops and hotel (her words: "it should just zoom into allt he things for the day"); a train's start point is drawn but not framed, so a travel day frames the city she arrives in; a saved camera never overrides the link. The map's own default stays Day. Shortlisted pins are lighter and more transparent everywhere ("the web app shoul dhave shortlisted in lighter more transplarent"), and the Level key has three lines. Each level switch has a check box ("it should be easily toggleable with check marks"); every level still starts on.

## 2026-12-27

- `7:30pm` **Four levels: Reserved, Confirmed, Assigned, Shortlisted** - Elisa: "markets are confirmed. i guess the levels musts be reserved (reservation made and confirmed) confirmed (have to go that day, slotted in for that day) (assigned, could work for that day) and shortlisted which is just not assigned at all to a day". Reserved is status Confirmed with Reservation Made ticked; Confirmed is status Confirmed without it (the markets, the New Year's Eve street party). Every tag, tile, popup and switch uses the four names; the filter has four switches and the Plan tab four tiles. A view saved with Reserved on keeps Confirmed on. The Plan tab editor and pin menu gain Confirmed, which saves without ticking Reservation Made, so changing a market's time no longer turns it Reserved. Nearest-first measures from the day's Reserved and Confirmed stops. The one-tap move is unchanged.

- `5:54pm` **Three lists: Reserved, Assigned, Shortlisted** - Elisa's travel rule: "keep track of things that are reserved, keep track of things that would most likely make sense on a given day but are not reserved (assigned) and keep track of all things not assigned but i want to keep as options throughout the trip (shortlisted)", and "Build all five". Every tag, popup, tile and switch now says Reserved (status Confirmed), Assigned (Assigned or Reservation Pending; a pending one also says "requested") or Shortlisted (Shortlisted or Researching). "Possible" and "No reservation" are gone; a Confirmed row with no booking on file says so under its tag. The three list switches say "N shown" or "hidden" in words. On a picked day the city's shortlisted places list nearest first, "about N min on foot" from the nearest Reserved stop of that day (else that night's hotel), straight line, no pin last. One tap moves a place between Shortlisted and Assigned ("Assign to Dec 28" / "Back to Shortlisted") through the Plan tab's existing writer; it never sets Reserved and never shows on a Reserved row, and the server refuses it if the row changed in Notion since the page loaded. Shared map popup and cards show the list name; Around Town is unchanged. The phone app is unchanged.

- `11:50am` **Reopening from the phone widget goes back to the last view** - Elisa: "it does not come back. ewhen i use the portal widget to open". The front address was sent to the last page only on the first load of a browser tab; Safari loads a widget link in the tab it already has, so she got the trip list, and the list was then saved as the last page. Now every load of the front address goes to the page open last, in any tab. Leaving by the Trips link still reopens on the trip list. A saved page that no longer opens (a deleted trip, no signal) shows the trip list on the next open instead of looping. The offline page's Trips link always shows the list.

## 2026-12-26

- `10:41am` **The app reopens where it was left** - Elisa: "keep the last view i had open every time i open the app so it doesnt reset me to 'vienna' but it keeps what i was looking at". Opening the app at its front address goes to the page open last (a trip or Elisa's Map; the trip list if that was last). A trip page opened from its card, or from /today, comes back on the same tab, day, filters, search and map position. Saved per browser. A link that names a view still opens that view; "Trips" still opens the trip list; Reset view still returns the default. Elisa's Map still opens on LA. Shared map: it now reports its zoom with its centre; Around Town draws the same. The phone app is unchanged.

## 2026-12-24

- `2:12pm` **Trip tab: a reserved row shows its day-of lines when opened** - Elisa: "Show day-of lines". An opened row tagged Reserved lists the rest of its Notes under line 1: seats, stations, meeting point, arrive-by time, name on the booking, phone. Closed rows, the pin popup and rows tagged No reservation or Possible still show line 1 only. Trip pages only; the phone app is unchanged.

## 2026-12-23

- `9:15pm` **Trip map: Reset view** - Elisa: "there should be a reset to default view to go back to default filters". A button beside the recenter control, amber when anything is changed. One tap returns All days, every status, type and city chip on, search empty, calendar off, Near me off, Ask results and an unsaved looked-up place cleared, Colour = Day, and the map framed on the whole trip. The Plan or Trip tab stays as it is. Trip pages only.
- `9:13pm` **Family admin page: named people only** - Elisa: "Named people only". The shared portal sign-in file keeps a separate family admin access; no change to what the map does.
- `7:37pm` **Trip map: day colours, day zoom, look up a place before saving, clean notes, offline refresh** - Elisa's six test requirements ("A trip overview, with places colored and grouped by day", "When I select a day, the map zooms to the things for that day", "Easy filtering by restaurants or activities", "No verbose notes in the app, including Claude's working notes or change-history text", "search for a Google Maps entry and see it on the map in relation to everything else, just to look. It must not be saved until I tell it to") and her "Worst three bugs".
  - Whole-trip map: assigned and booked pins take their day's colour, with the same dot on the date chips, the Trip tab day headings and the Plan tab day cards. A "Colour: Day / Type" switch on the map goes back to type colours. A picked day always shows type colours.
  - A picked day frames that day's stops. The far end of a flight (Los Angeles on the day she lands) is drawn but no longer zooms the day out; both tabs use the same rule.
  - An assigned or confirmed place shows its Day and Time in the pin popup, so it can move to another day in one save.
  - "Only restaurants" and "Only activities" buttons in the type row; the choice holds across a day and All days.
  - Notes: the popup and an opened row show line 1 only (Elisa, on the opened row: "First line only"); search still reads every note line, minus dated stamps, "Elisa marked ..." lines and Claude's working notes. Nothing in Notion is changed.
  - Search has "Look up off this trip": a name is searched in the free lookup within about 100 km of the trip's pins, or paste a Google Maps link. The place shows as a dashed "?" pin marked "Not saved". "Save to trip" adds it as Shortlisted with a type and city she picks; "Remove" drops it. New routes `GET /api/trip-items/lookup` (writes nothing) and `POST /api/trip-items`. No paid Google call.
  - Phone: a search button on the map opens the same search.
  - Offline: a refresh on a trip page shows that trip, whatever day or tab was open. A page opened once is saved on the first visit. A page never opened shows a "No connection" page, not the home page.
  - Shared map: the popup's Notion link is hidden for an item with no Notion page. Around Town is otherwise unchanged; the phone app is unchanged.
- `5:47pm` **Portal sign-in is per person** - Elisa: "we should have a password for me, a passowrod for cathy, and password for nicole and everyone else each with restricted access". The portal sign-in (`ef_portal`) now says who signed in; the map opens only for people whose access includes the Travel map (her picks: Elisa and Cathy). A changed password or removed person loses access within a minute. The travel map password, its /login page and the Sunzzari app's keys work as before.
- `3:20pm` **Map: unassigned pins are grey, one tap to "not assigned"** - Elisa: "it should be easy to see all things on the map and filter for things like activities that arent assigned or restaruants that arent assigned. not filtered by day", "things assigned in bold color and not assigned in greyed out colors". Shortlisted pins are grey; assigned and booked keep their type colour. New chips after Select all: "Activity not assigned N", "Restaurant not assigned N", one per type that has any. Assigned and booked pins are never grouped into a count bubble and draw above it; a bubble of only unassigned pins is grey. Web map only.
- `4:10pm` **Old pin table: 4 wrong Vienna places blanked** - Elisa: "Fix them". The Ring tram pin sat in Krems, Naschmarkt and Belvedere gardens were off, the concert broadcast pointed at a bar. Naschmarkt and Belvedere now carry an address and a saved pin; the other two have no single place and show under "without a location".
- `3:20pm` **Train stations: reads "Vienna Airport station", search stays near the trip** - the airport train had no pin because the lookup wanted a capital "Station"; unfenced, that name returned a station in Boston. Station searches are now fenced to 150 km around the trip's own pins. Feeds the phone's trip pins too, no app release.
- `3:20pm` **Trip tab: short rows** - Elisa: "all of the text isn't so verbose", "really clear what has a reservation already made, what doesn't, and what are possible activities". Each row is time, name, a word tag (Reserved / No reservation / Possible) and line 1 of Notes; details on tap; a picked day lists its city's ideas; a booked hotel is a card, not a row every night. The map popup keeps line breaks. A status save no longer adds a dated line to Notes. Line 1 of a closed row stops at two lines; tap the row for the rest.

## 2026-12-21

- **Tech Overflow pouch** - Elisa: "international adapters are in the tech overflow pouch along with luggage scale and chromecast". New Notion `Pouch` option, listed after Tech in the packing screen and the add-an-item menu.

## 2026-12-19

- `2:41pm` **Packing: grouped by pouch, opens on your own list** - Elisa: "make filter and sort easier so that me (elsia) can see everything left i have to pack". Packing now opens on Elisa / Cathy / Everything tabs (remembered per browser, starts on Elisa), grouped by the new Notion `Pouch` field with "N of M left" per pouch. Pack all ticks every item in a pouch the chosen person still owes, after one confirm. Tapping a pouch name shows only that pouch. Group by pouch, bag, category or none. Who, category, bag, status and sort sit under More filters. Add an item can set a pouch. View settings moved to a new key, so everyone starts on the new default once.

## 2026-12-02

- **Elisa's portal sign-in also opens the map** - Elisa: "put all of those at the same web address personal.elisafazzari.com with one password". The map now also accepts the sign-in from personal.elisafazzari.com (cookie `ef_portal`, checked in `lib/portal-auth.ts` with `PORTAL_SECRET`) for viewing and editing. On the new map.elisafazzari.com address, a signed-out browser goes to the portal sign-in. Nothing else changes: the travel map password, its /login page, elisa-travel-map.vercel.app and the Sunzzari app's keys all work as before.

## 2026-11-30

- **Tokyo and Mexico City restaurants can be added and pinned** - Both are Restaurant Guide Locations in Notion but had no area on the server, so an add was refused and an address saved with no pin. They were all 15 rows on the address sweeper's 2026-11-30 list. Each now has an area (Tokyo 40 km, Mexico City 30 km), checked locally: a Tokyo pin inside the area saves, a Paris pin on a Tokyo row is refused.
- **An add can carry its Good For tags** - `POST /api/places` takes `goodFor`, so the Sunzzari app and the shared Claude/Gemini add command save a whole restaurant in one call.

## 2026-11-22

- `11:30am` **A new address no longer freezes a page** - Elisa's Rosewood Schloss Fuschl spa and tea (Vienna 2026, Reservation Pending) did not appear on the map. When a trip item or Around Town place has an address but no saved pin, the page looks it up on OpenStreetMap while it refreshes. That lookup was marked "never cache", which Next.js does not allow on a page that refreshes on a timer, so every refresh failed and the page kept showing its old copy (Vienna itinerary and /around-town, Vercel logs 2026-11-22). The free lookups (OpenStreetMap, US Census, airport search) now keep their answer for a day, so the refresh completes and the pin is saved as before. Same lookups feed the Sunzzari app's trip pins and Around Town, so the phone gets the fix with no app release. Still free only, no Google.
- `11:22am` **Open in Maps finds the place again** - Elisa: "the 'open in google maps' for vienna is broken. it is not linked correctly". The pin popup's Open in Maps / Directions button searched Google for the Venue field first, and in Vienna 2026 Venue holds the street and district ("Herrengasse, Innere Stadt" for Cafe Central), so it opened a street, not the place. It now searches the place's name (bracketed notes dropped) plus its street address, or its city when there is none; Directions uses the same when there is an address. Flight and train pins still open at their station or airport pin. The unused `query_location` parameter is gone. Shared map, so Elisa's Map gets the same fix.
- `10:52am` **Calendar scrolls to the last day** - Elisa: "why cant i see the whole trip dates or scroll to the right?" The calendar grid was only as wide as its panel and cut off the later days (Vienna 2026 stopped at Dec 31). It now takes the full width of all its day columns and the panel scrolls sideways to the last day. The Morning / Midday / Evening labels stay pinned on the left while you scroll. Laptop and phone layouts both checked.

## 2026-11-08

- `8:59am` **Packing: add an item, change a bag** - Elisa: "also make an option to add something" and "or select/change a bag". **+ Add an item** opens a form (name, who packs it, category, optional bag; who and category are required, never guessed) and creates a Trip Packing row for this trip only via `POST /api/packing` (both boxes unchecked; the Master Packing List is not changed). The Bag cell is now a dropdown on every row (under the name on phones) that saves the Compartment to Notion; an item already in two bags keeps that pair as a choice.
- `8:52am` **Packing: remove an item, and a Bag column** - Elisa: "make an option to delte something from the packing list" and "add a compartment column and filter (carry on/backpack/checked bag, etc". Each row has a remove button that asks once (Remove / Keep), then offers Undo; it moves only this trip's Trip Packing row to Notion Trash (`DELETE /api/packing/[id]`, undo = `PATCH {{restore:true}}`), never the Master Packing List. New **Bag** column from the Notion Compartment property (shown under the item name on phones) and an **Any bag** filter: Backpack, Carry-On, Lole, Checked Bag, Wear, Bag not set.
- `8:28am` **Packing: filters and sort, no legend** - Elisa: "get rid of the legend. also add some sorting and filtration capabilities. add an easy way for elisa to see her remining things and cathy to see her remaining things. dont refresh the view for everyone. one person changing the view should only change thiers. instead of the show toggles just make filters and sort". Legend and Show toggles removed. Tapping **Elisa N left** or **Cathy N left** shows only that person's remaining items (tap again for everything). Filters: find an item, status (any / not done / done / Elisa still to pack / Cathy still to pack), who, category; Sort: by category, A to Z, by who, not done first. The view is saved in each browser's own storage (`packing-view-v1`), so one person's filters never change the other's; ticks still save to Notion for both.
- `8:15am` **One shared packing table + show filters** - Elisa: "you should have toggles for show unpacked items, show all, etc" and "a one page view that cathy and elisa both look at. like item then column cathy elisa". The Mine / Cathy / All switch is gone: one table, item - who - Elisa column - Cathy column, grouped by category, with Elisa N left / Cathy N left / N of M done on top. **Show: Unpacked / Packed / All items** (All by default; a row you tick stays put under Unpacked until you change a filter). The four who-labels in the key are now filters too (tap to show only that kind). A cell is a dash when that person has nothing to pack for the item; a One of us item the other person packed reads "covered".
- `8:10am` **Checked items stay on the list** - Elisa: "i dont want you to get rid of the item once ive checked it". Mine and Cathy now show every item on that person's list; a checked one stays in place, ticked and struck through, and the count says how many are left. A One of us item the other person packed shows "Cathy packed it" / "Elisa packed it".
- `8:06am` **Packing is its own mode** - Elisa: "packing should be a separate mode. you dont need to see the map while youre packing. it can be next to plan and trip toggles. also there should be a way to mark clearly the items that are shared that only one of us needs to pack vs. the ones that we both need to pack vs the ones that are individual that only one of us needs to pack". New **Packing** toggle beside Plan and Trip (`?view=pack`): full-page list, no map, no filter rows, no search. The Packing section left the Plan panel. Every item carries a plain label from its Notion `Who`: **We both pack** (Each), **One of us** (Shared), **Elisa only**, **Cathy only**, with a key at the top. In All, each row has one box per person who could pack it (E and C, or just the owner's).

## 2026-11-07

- `2:54pm` **Packing on the Plan tab** - Elisa: "where is the packing dashboard", then "Yes, build it". New **Packing** section in the Plan tab's side panel (under To do, folds away like the others) showing the trip's Notion Trip Packing rows: **Mine / Cathy / All**, grouped by category. Mine and Cathy show only what that person still has to pack, using the same rule as the Notion per-person boards (`lib/packing.ts`). Ticking a box saves `Elisa packed` or `Cathy packed` in Notion through the new `PATCH /api/packing/[id]` (same password as status edits; writes only that one checkbox, never creates or deletes a row). Web only; the Sunzzari app has no packing screen.

## 2026-10-26

- **Back to list on Elisa's Map** - Elisa: "there should be a back button for the right side list because when i click on one it stays on that results. i want to be able to click and go back very easily". A place opened from the list, a pin or Find it now opens at the top of the panel with a **Back to list** button (or Esc), which closes it and puts the list back exactly where she was. Website only; the phone opens places in a sheet she swipes away.

## 2026-10-25

- **Phone search reaches every area** - the new world list is behind the site password, so `/api/around-town/search?world=1` (which the phone calls without a key) could not read it. The search route now asks this deployment's own fixed address (`VERCEL_PROJECT_PRODUCTION_URL`, never the request's Host header) and passes the site password itself, server side only. A world search itself now needs the same proof as the world list (the phone's Notion key, the site cookie or the password); the plain search the current phone build uses is unchanged.

- **Elisa's Map: one map for every place, opens on LA** - Elisa: "maybe around town should be changed to "Elisa's Map" but default filter to LA. then i can pan to wherever. but hong kong restaurants should not come up for if im in LA. it should be harder to expalnd my search but it should be possible". Around Town kept only LA and SF Bay rows, so the ~120 travel restaurants pinned today showed on no map. Now `/around-town` (URL unchanged) is titled Elisa's Map and holds every area (566 places): it opens on LA, an area menu (LA, SF Bay, each travel area with its count, Everywhere) replaces the LA / SF Bay chips, a search stays in the area and says "N elsewhere" with a **Search everywhere** button, and panning over another area with places shows **Show places in X**. Near me goes by distance whatever the area. Areas come from the travel Location and `AWAY_AREAS` (`areaFromText`, `areaFromCoords` in `lib/aroundtown-shared.ts`); a travel row uses only its saved pin, never the LA venue lookup. New cached `/api/around-town/world` (with an `areas` list) and `/api/around-town/live?world=1` for the phone; `/api/around-town/search` takes `world=1&area=` and answers `elsewhere`. **`/api/around-town` without `world` is unchanged** (same 419 places, checked id by id), so phones on the current build see no change. `TripMap` gets an optional `onIdle` callback; trip pages are untouched.

- **Vienna places can be pinned** - Elisa asked for Gemini to find Google Maps links for the places that only needed a pin. 19 Vienna links checked out against a free map (all within 60 m of their address) but the server refused every one: Vienna was added as a Restaurant Guide Location for the 2026 trip without a row in `AWAY_AREAS` (`lib/place-areas.ts`) or `RESTAURANT_LOCATIONS` (`lib/aroundtown-shared.ts`), so no Vienna place had an area to check a pin against and none could ever be pinned. Both now list Vienna (25 km around the centre). Nothing on the phone changes.

## 2026-10-21

- `3:20pm` **Hover popup no longer flickers** - Elisa: "the hover is still very glitchy ... do it over carousel bakery when zoomed like this its flickering". Reproduced locally on Carrusel Bakery: a moment after a hover popup opened, its tail slid over the top of the pin. That read as leaving the pin, so the popup closed, the pin was under the pointer again, it reopened, and so on. Now any part of the popup (content, frame, X, tail) counts as still hovering; leaving both the pin and the popup closes it. Shared `TripMap`, so trips and Around Town both get it. Nothing on the phone changes.

- `2:51pm` **Pinch over pins, a click that keeps your zoom, hover popups that close** - Elisa: "when im on the around town one i cant use to fingers on the trackpad to zoom", "when i click on an entry it zooms very close and i dont always want that", "the preview ... doesnt go away when i [hover] away". (1) A trackpad pinch over a pin or bubble sends many tiny zoom steps; each was rounded away, so on Around Town, where the pointer is nearly always over a pin, a pinch did nothing. The steps now add up. (2) Clicking a pin or list entry keeps the current zoom and only pans if the place is off screen; from far out (zoom under 11) it zooms to city level, never street level. (3) A popup opened by hovering closes shortly after the pointer leaves the pin, unless it moves onto the popup. A clicked popup still stays open. All three are in the shared `TripMap`, so trips and Around Town both get them. No API route changed, so nothing on the phone changes.

## 2026-10-19

- `9:08pm` **Your Notion statuses, type-coloured pins, and a map that takes the pinch** - Elisa: "booked and planned are overlapping so thats very confusing phrasing. use what i use on my notion", "booked or planned overcome the restaurant/activity so you cant tell whats a restaurant/activity", "sometimes zooms the whole page", "sometimes the white cards don't show up if you zoom". (1) The status chips, summary tiles, day lists and the pin dropdown say **Confirmed / Assigned / Shortlisted**, her Notion values (Reservation Pending counts with Assigned, Researching with Shortlisted). (2) Why her Vienna dinners and markets were missing: the Confirmed chip was switched off (a tile tap shows one group only), and an off chip looked almost like an on one. Off chips are now struck through and read "hidden". Every Confirmed and Assigned Vienna item was checked against Notion and has a pin. (3) A pin's **fill is its type** (restaurant red, activity green, hotel blue), and its **ring is the status**: solid white Confirmed, dashed white Assigned, no ring and faded Shortlisted. (4) A pinch or scroll that starts on a pin or a white card now zooms the map; before, the card swallowed it and the page zoomed instead. Page zoom is off on this app (`maximum-scale=1`). (5) Search cards are picked from what is on screen; before, the 8 card slots could all go to pins outside the view. Around Town pins are unchanged (they pass their own style); the pinch and card fixes reach it too, as it is the same map. No location code or API route changed, so nothing on the phone changes.

- `7:50am` **The unmapped list survives Near me, on both pages** - Elisa: "make sure to always include an unmapped section so i dont lose out", then "why didnt you touch the trips?". Near me ranks by distance, which a place with no pin does not have, so turning it on dropped every pinless place and the whole "Not on the map" section disappeared. That is the only place such a place can be seen or acted on, so it was gone from the page entirely. Fixed on **both** Around Town and the trips page: the unmapped list is now taken from the filtered list before Near me runs, and the note under the heading says so while the filter is on. Near me still narrows the map, the day lists and the counts. On Around Town, picking an area did the same thing to a place whose region is unknown, since unknown is not the same as being somewhere else; those are kept too. A place with no pin can no longer be filtered off either page: the only way it leaves the list is by getting a pin. The shared `UnmappedList` component is unchanged, `nearest` in `lib/place-search.ts` is unchanged so its Swift twin needs no edit, and no location code or API route changed, so nothing on the phone changes.

- `6:05am` **Search reads notes again, and knows Markt is a market** - Elisa: "when i search market only 2 things come up ... what about the salzburg markets? ... the name is 'markt' but when i search 'market' it should come up because that word is in the notes". Notes are searched again (they were dropped earlier today to quiet one noisy match, which was the wrong call). Results that match a name list first, then notes-only matches marked "in notes". An English word also matches its local form in names (market/Markt, Christmas/Christkindl/Weihnacht, palace/Schloss and a few more, `LOCAL_FORMS`), so on Vienna 2026 "market" now lists all six markets first, Salzburg's included, then six passing mentions.

- `5:48am` **Calendar beside the map on a laptop** - Elisa: "its still very clunky when i have the calendar open and the map. i cant read the card on the map. its blocked". With the calendar on, a laptop now shows the calendar in the right column and the map at full height on the left, so a pin's popup is never cut off. A phone keeps the calendar above the map.

## 2026-10-18

- `11:51am` **Search: results list, highlighted dates, cards on the map, overrides every filter, one-tap clear** - Elisa: "as im searching, matching items should come up below the search bar. and if the thing is assigned to a date that date should be highlighted. and the white cards on the map for the results should come up ... all the dates should be highlighted, and all the map cards should come up if not too crowded", "a search should always search ALL TRIP ITEMS ON ALL DAYS ... it should override the filters", "there should be an easy x button on the search to clear". A results list drops down under the search box (name, type, day, leg; tap to open it on the map). Every date with a match lights up in the date bar and the calendar. Each result gets a small white card on the map, up to 8, skipping any that would sit on top of another at the current zoom (`TripMap` `cards`). While searching, every filter (groups, types, legs, Near me, the picked day) is paused and a banner says so; clearing the search brings them back. Search matches name, venue, address, type and leg, no longer notes. An ✕ in the box clears it.

- `11:44am` **Search works with a popup open** - Elisa: "the search does not work at all when something is clicked. everything bugs out and i can only type one letter at a time and no results come up". Each keystroke redrew the open popup and Google's popup took keyboard focus every time it was redrawn, so the search box lost focus after one letter. The popup no longer takes focus (`shouldFocus={false}`), and typing in search closes it so the results show.

- `11:43am` **Hover opens the pin's own popup** - Elisa: "i dont want you making a separate card. i want you just to have this open when i hover. but if there are too many close to each other, it flickers." The hover card is gone; resting on a pin for a quarter second opens its real popup. No flicker: the popup stays open when the pointer leaves (until another pin is rested on, the map is clicked, or its X), and a hover-opened popup never pans or zooms the map, so no other pin slides under the pointer. A click still opens and zooms as before. Reaches Around Town too.

- `11:37am` **Three choices: Idea / Planned / Booked; a small dropdown in the popup; steady hover** - Elisa: "i dont like how this looks", "the hovering is stuttering too much when there are items close to each other", "for the planned vs. booked. you can make a small drop down next to assigned", "its not clear what the difference is between considering, planned, to book, booked ... can we clean up the choices?" (her pick: Idea / Planned / Booked). The chip row, tiles and day lists now speak in three groups; Considering is shown as Idea, and a legacy Reservation Pending row counts as Planned. The popup's dark Plan this block is gone: the status pill is a small Idea / Planned / Booked dropdown, day and time appear only once something changes, and Drop is a small link. The hover card waits a moment before showing and before hiding, so sliding across close pins no longer flickers.

- `11:32am` **Hover cards, planning from the pin, and nothing left off the map that can be placed** - Elisa: "can you make it so that hovering over an item on the map shows the description? also some of the items are not on the map. how do you make it so that you are not missing to add items to the map?", "theres no way for me to toggle, confirm, or assign to date in the map", and as a universal rule "for flights they should map to where they leave and arrive. same for trains" / "always search for a specific station or airport. dont just assume theres only one in the city. it should always come from my travel booking."
  - **Hover card** (`TripMap`): name, type, status, time and the start of the notes. Reaches Around Town too. Clicks pass through it.
  - **Plan this, in the pin's popup**: Considering / Planned / To book / Booked / Drop, day and time, saved through `/api/trip-items`. The side panel keeps the editor only for items with no pin.
  - **One trip loader** (`lib/trip-items.ts`) for the trip page, the phone's pins and the trip JSON, so all three agree. A row with an address and no pin is placed by the free lookup, checked to land near the trip's other pins, and saved to the row (Das LOFT). Max 5 a read, never a paid call, never from a name alone.
  - **Flights and trains: a pin where they leave and one where they arrive** (`lib/transport-pins.ts`), the arrival as a second pin on the same item. Ends come ONLY from the booking text: airport codes in Notes (first = leave, last = land; Vienna 2026: SFO > VIE, VIE > LAX) and stations Notes name (Salzburg Hbf > Wien Westbahnhof). A city alone is never guessed into a station; such a row stays off the map. Saved once; a row that has its arrival pin is left alone. **Reaches the phone's pins with no app release.**
  - **"ß" matches "ss"** in the free address check (`lib/place-lookup.ts`): no German "-straße" address could ever be placed. Reaches Around Town.
  - **All days frames the trip, not the flights**, so SFO and LAX do not zoom the map out to the world. A selected day still frames its own flight.
  - **Not on the map says why**: needs airport codes / stations from the booking, address could not be placed, or no address.

- `11:01am` **Every chip starts on, each row has Select all, and search re-frames the map** - Elisa: "for calendar and map the default should be select all. and there should be select all buttons. also the search is not working. when i have the calendar pulled up the search should work and filter the map and the calendar for trip items". Type and leg chips used to mean "only these", so with none picked every chip looked off while everything showed; they now start on and a tap hides that kind (dashed when off), same as the group chips. Each chip row has a Select all button. Search did filter the calendar and the pins, but the map stayed zoomed out over the whole country, so it looked broken: every filter and the search are now in the map's re-frame key. The search is saved in the URL (`q=`). URL params changed: `hideTypes`, `hideLegs`.

- `10:54am` **The map's Considering switch is gone** - Elisa: "there are two places to toggle considering. that is redundant. take away the switch on the map". The Considering chip in the group row is now the one switch.

- `10:54am` **A filter that hides a day's plans now says so** - Elisa, with the Hotel chip on: "it says nothing is planned for dates other than dec 27 but that is not true". The data was right; the Hotel filter hid every non-hotel plan and the panel said "Nothing planned". The Plan panel's day view and its Day by day rows now say "N planned, hidden by your filters. Show all", and Show all turns off every filter (type, leg, search, groups).

- `9:03am` **One Booked / Planned / To book / Considering row** - Elisa (audit H1): "replace the layer and status chip rows with one Booked / Planned / To book / Considering row, keep the map switch." The layer row and the status row are gone on both tabs. One row of four group chips (`GROUPS` in `lib/plan.ts`) is the only show/hide filter; the summary tiles show one group only (tap again for all) and the map's Considering switch flips the same group. Hotels sit in their status group. Saved in the URL as `show=`.

- `8:32am` **A trip read asks Notion for that trip only** (`fetchTripItems`). It read all ~690 Trip Items rows and kept one trip's, on every trip page, phone pin refresh, assistant answer and build; two builds in a row hit Notion's rate limit. Now filtered by the Trip relation: Vienna returns the same 123 rows in 2 requests instead of 7. Found by the 2026-10-18 workflow audit. **Reaches the phone's pins with no app release** (faster, same answer).

- `7:58am` **Calendar on the Plan tab: the trip by day and by block** - Elisa: "a trip calendar that is by day, by block, and the things that are confirmed. then you should be able to click on the day or each event to see things on the travel map", then "when you display the calendar (toggleable on and off) you get rid of the date bar up top to make more room". A Calendar switch on the Plan tab (`components/TripCalendar.tsx`) puts a grid above the map: one column per trip day, rows All day / Morning / Midday / Afternoon / Evening / Night / Any time plus a Sleeping row for the hotel, each plan in its status colour. While it is on, the date bar is hidden (the calendar's day headers pick the day) and the side panel stays. Rough times land in their block by the same anchors the day view uses and show as the word. Tapping a day header puts that day on the map; tapping an event selects its day, opens it on the map and in the editor. Same filters, layers and Considering switch as Plan; the Booked tile or Confirmed chip narrows it to booked only. Saved in the URL as `cal=1`.

- `7:40am` **One password for the whole travel map; summary tiles filter the map; the day frame keeps ideas on screen** - Elisa: "there should be a whole password to the travel map that cathy and i can use to view and enter", "the zoom should keep the considering on screen. also when i click these they should display on the map", and on the Restaurant chip: "it does not filter for the 'considering' to only the restaurants".
  - **Password gate** (`proxy.ts`, `lib/site-auth.ts`, `/login`): every page and API now needs the password, which is the existing `AROUND_TOWN_PASSCODE`, so there is nothing new on Production. Signing in sets a year-long cookie that also unlocks every edit (Plan tab and Around Town): no second passcode. Fails closed: with the variable unset, nobody gets in. Sign out from the Plan panel or Around Town. Open: the sign-in page, the Notion webhook, and static files.
  - **The phone keeps working.** Its keyed calls pass on its Notion key, checked against Notion. Three reads it makes without the key (trip pins, Around Town, Around Town search) stay open for now; they close once `sunzzari-app` sends the key on them. Webviews of these pages ask for the password once.
  - **Tiles are filters**: tap Booked, Planned, To book or Considering under "Where it stands" to show only those on the map; tap again to clear.
  - **The filter was working; the frame hid it.** A selected day zoomed onto her two planned cafes and every Considering restaurant sat off-screen. With Considering on, the day's frame now includes that leg's ideas within 15 km (a Wachau day-trip idea no longer zooms a Vienna day out to the region), any fit stops at street level (`TripMap`, reaches Around Town too), and every count follows the active filters.

- `7:27am` **Considering is on the map by default, with a switch on the map** - Elisa: "all of the 'considering' should display on the map with easy toggle on/off". The Plan tab now opens with every Considering item drawn (small faded pins), and a Considering switch sits in the map's top-left corner. On a selected day the map shows that day's plans plus every Considering item on the trip, not only that leg's; it stays framed on the day's plans. The day panel's list is labelled by leg ("Considering in Salzburg").

- `7:12am` **Plan tab: a trip planning dashboard on the trip map** - Elisa: "a trip planning dashboard connected to the travel map... so I can see what things I have booked, what things I still have left to do, and the map representation of the things that I'm considering or confirmed on each day." Then: "nicely look at each days planned/assigned things just on the map", "considering items... that i can also see on the map if i toggle", "a to-do per day? and a to-do overall?", "highly modular in terms of the views i can make".
  - **Plan / Trip toggle** on every trip page, same map. Opens on Plan until the trip starts (trip time zone), on the day view after. No new map: `TripMap` is still the only one.
  - **Plan panel** (`components/PlanPanel.tsx`, `lib/plan.ts`): Booked / Planned / To book / Considering counts; To do = her open Central Tasks on the trip's Master Project plus every Reservation Pending item; Gaps from your dates = nights with no booked hotel and legs with no booked way in (computed, never written as tasks); Day by day for every trip date, each with its own to-do count. Nothing Claude suggested can reach To do.
  - **Day map**: a selected day shows only her plans (Confirmed, Assigned, Reservation Pending) plus that night's hotel, numbered 1, 2, 3 in time order, framed on those plans. Previous / next arrows step through the trip.
  - **Layers**: Planned, To book, Hotels, Considering, each on and off by itself. Considering is off by default and draws small faded pins.
  - **Every setting is in the URL** (view, day, layers, folded sections, type / status / leg filters), so a view can be bookmarked.
  - **Click to plan, book or drop** (`PATCH /api/trip-items/[id]`, `lib/trip-item-write.ts`), behind the same passcode as Around Town. Enforces the trip status tree: a day for Assigned / To book / Booked, a checkout day for a booked hotel, both date fields cleared on the way back to Considering, Drop = Cancelled, nothing deleted. Stamps Notes `[map date]` and reads the row back before reporting success. **The phone's trip screens show the change with no app release.**
  - Reads added: Trip Legs (full rows) and the trip's Central Tasks. Each failure is shown on the page, never rendered as empty.
  - `TripMap`: `MarkerStyle` takes an optional size and opacity, and a pin is restyled when its style changes, so a saved status or a renumbered day reaches pins already drawn. Around Town pins draw as before.

## 2026-10-11

- `11:31am` **"Want to Try" is now "Bookmarked"** - Elisa: "instead of want to try put "bookmarked" because it doesn tmake sense to have havent tried vs .want to try". The gold legend line, the filter chip and the search note say Bookmarked, and typing "bookmarked" in the search filters to those places. The Notion column keeps its name (Thinking About), so no data moved.

- `10:23am` **Around Town pins are three colours, Bad is hidden by default, and two new chips** - Elisa: "make hide bad the default. make want to try as a special colored pin. also havent tried vs tried. thats how i want you to color them."
  - **Three pin colours and nothing else** (`colorFor` in `lib/aroundtown-shared.ts`): gold is Want to Try, blue is Haven't Tried, grey is Tried. The rating colours (Top Choice, Great, Good, Bad) no longer colour a pin; the rating still shows in the list row, the place's sheet and the edit form. Activities follow the same three colours. A place ticked both Want to Try and Been There shows as Tried. The legend lists the three. **The phone's pins change colour with no app release**; its legend needs the next build.
  - **Hide Bad, on by default.** Places rated Bad are left off the map, the list and a search until the chip is switched off. A search for a Bad place by name finds nothing while it is on.
  - **Been There chip.** Shows only places we have been to. It and Haven't Tried switch each other off.
  - Trip maps are unchanged and still colour by planning status. Whether they take the three colours is undecided (her words: "lets decide that later").

## 2026-10-08

- `8:55am` **A restaurant cannot be added without a Location and an address, and travel cities can be pinned** - Elisa: "anytime a restaurnt is added to the guide location, address, lattitude should ALWAYS be added". 122 of 495 Restaurant Guide rows had no pin, nearly all of them outside Los Angeles and the Bay Area, because this server refused to look anything up there. This changes the phone too, with no app release: its address lookup and address save now work for every Location.
  - **The add is blocked** (`createPlace`). A new restaurant with no Location or no address is refused with a plain message naming what is missing (her choice, "Block the add"). The website's Add form says so before the tap and keeps the button off until both are filled. Activities are unchanged. The phone's own Add screen still writes to Notion directly and is not blocked yet; that is the next change, in `sunzzari-app`.
  - **Every Location has an area** (`lib/place-areas.ts` `AWAY_AREAS`, `areaFor`). Paris, Hong Kong, Chengdu and the rest each get a city or region wide guard area, so Find and a typed address are looked up and checked there the way LA ones are. Around Town itself still lists and draws only LA and the Bay.
  - **Paste a map link when the free maps cannot find it** (`lib/map-link.ts`, `mapLink` on add and edit). Her answer to what should happen then: "figure out a way to ask me to help". She pastes the place's Google or Apple Maps share link; the pin is read out of the link and checked against the place's area. Nothing is paid for and no geocoder is called. Only map hosts are ever fetched. Not yet tried with a real short share link from her phone.
  - **One list of incomplete rows** (`GET /api/places/incomplete`). Rows with no Location, no address or no pin, plus rows carrying a `To Verify` note. The weekly check, the fix skill and the phone will all read this one answer. It returns 59 rows today.
  - **Two wrong-address matches fixed** (`pinAddress`). A mapped street now has to match on every distinctive word: the word "Street" alone had matched 11-15 Bridges Street to 11 Man Kwong Street. A house-number range ("11-15") now matches a number inside it, and a Hong Kong style address ("Shop B, G/F, Jade Centre, 98 Wellington Street") is tried by its street line.
  - `RESTAURANT_LOCATIONS` gains Chengdu and Shanghai, added in Notion today.

## 2026-10-07

- `4:36pm` **The search finds what she expects: her examples are now the test** - Elisa, third report: "The search feature is still not working ... when something has multiple locations, it's not showing all the locations ... for example mian ... jian bing, that should show Yu Ji Stone Mill Chinese Crepes but it doesnt. I also want to be able to search for Chinese food near me or Chinese food in San Gabriel Valley ... the colors don't actually show on the bubble, so it's completely pointless." Each had its own cause, and none was in the search box.
  - **A row with a blank Location no longer vanishes.** Around Town dropped any Restaurant Guide row with no Location unless its Neighborhood matched a short word list, and "Rowland Heights, CA" was not on it. Yu Ji never reached the search. A blank Location is now also admitted on a California city this server knows (`regionFromRowText` in `lib/place-areas.ts`) or the ZIP in its address. Chengdu and Shanghai rows still stay out.
  - **An address with no pin gets a pin.** A row typed into Notion had an address and nothing else, and stayed off the map until someone tapped Find it. Reading Around Town now pins such rows from their own address with the free geocoders, checks the pin is inside the row's LA or Bay box, and saves Latitude and Longitude (`pinAddressedRows` in `lib/aroundtown.ts`). At most 5 a read; a failure is remembered for a day; a row with no address is never guessed. Pinned on first run: Yu Ji and Huge Tree Pastry.
  - **A rating colour wins over grey** (`colorFor`). A place is only rated once we have been, and been-there grey was applied first: 239 of 414 pins were grey and the four rating colours showed on one. Grey now means been there and not rated (9 pins). Bubbles on Around Town take the colour most of their pins have. **The phone's pins change colour with no app release**; its bubbles need the next build.
  - **Chains show every branch.** A search frames every match in the whole region, Orange County included (Mian's main branch is in Costa Mesa, outside the LA-proper frame); picking a chain from the list frames all its branches instead of zooming to one. Browsing with no search keeps the LA-proper frame.
  - **Better answers** (`lib/place-search.ts`): "Chinese" also covers Taiwanese and Dumplings ("chinese food in san gabriel valley" went from 26 to 37 places); results are ordered by her rating, Top Choice first, Bad last; an area question hides a matching chain's branches outside that area; the same dish under two names finds either ("jian bing" and "Chinese crepes"); "mian" no longer returns Damian.
  - `scripts/search-check.mjs` now checks her examples by NAME, plus that Mian has 3 pins, Yu Ji is on the map and no rated place is grey. The old version checked counts, and passed twice while all of the above was broken.

## 2026-10-06

- `8:01am` **Search matches you can see, single pins instead of bubbles, and a map that never opens on the whole world** - Elisa: "i searched jian bing and nothing acame up. also, the bubbles are over-clustering. i want to see individual entries where I can ... Bubble should only be used in the case where there are too many bubbles to display. Also, if there are multiple hits for a search term, all of the items should be highlighted on the map, and a list should be shown ... This should be the case for travel map as well."
  - **"Jian bing" was found but hidden.** The place has no pin, so nothing was drawn and it sat under "Not on the map" below everything else. While a search is active the panel now opens with "N matches for ...", and a match with no pin is listed first, with Find it.
  - **Spacing does not matter in a name**: "jianbing" and "jian-bing" find Jian Bing (`lib/place-search.ts`). Changes the phone's search too, with no app release.
  - **Bubbles only when crowded** (`components/TripMap.tsx`, the one map, so trips AND Around Town): with 60 pins or fewer in view every pin is drawn on its own; past that, nearby pins merge, within a smaller radius than before (50, was 80). `MAX_SINGLE_PINS` and `BUBBLE_RADIUS_PX` at the top of the file are the two numbers.
  - **The map no longer opens on the whole world.** The first fit ran before the map had a size, and nothing fitted it again until a filter changed, so a search with no pins was left looking at the globe. It now fits once more when the map has drawn. Trips get this too.
  - Checked locally: "jianbing" lists Jian Bing with the map still on LA; "restaurant cafe in san gabriel valley" shows 11 matches as single pins; Vienna 2026 shows two bubbles at country zoom (97 pins) and single pins once zoomed into Vienna.

## 2026-10-05

- `7:10am` **Near me draws only the pins that are near** - a chain with one branch close by was also drawing its branch across town, which stretched the map away from her. `TripMap`, the one map, gained an opt-in `pinFilter`; Around Town's near me passes it, trips do not, so trips are unchanged. Seen on the phone, which has the same fix in its next build.
- `7:00am` **Around Town search understands a question, not only a name** - Elisa: "i want a search feature. either keyword search or claude ai search like 'jian bing in rowland heights' or chinese food near me. and i want to be able to search by name". The Search box used to match the whole typed sentence as one string, so a question found nothing. It now reads the words: a name ("bestia", or "best" on the way there), a dish or any word written on a place, a type ("cafe" also means her Coffee, Bakery and Pastries tags; "chinese" also Szechuan, Dim Sum and HK), an area ("san gabriel valley", "626", "westside", "south bay", "the valley", "marin", "east bay"), "haven't been" / "want to try" / "top choice", and "near me". A match on the name is listed first. A line under the bar says how the question was read.
  - **Keyword search, no Claude call**, so a search costs nothing (her rule of 2026-09-28). It finds her own saved places only, by words written on them: name, neighborhood, address, Good For, Top Dishes, Comments.
  - **One rule, `lib/place-search.ts`.** The website runs it in the browser; new `GET /api/around-town/search?q=` runs the same code for the Sunzzari app, over the cached place list, with no Notion read per search. There is no Swift copy. **Changes the phone too**, once its next build ships.
  - **Near me** is a new chip, and the words "near me" in a question switch it on: within 5 miles, nearest first, with the distance on each row; if nothing is that close it shows the 5 nearest and says so. Her location stays in the browser and is never sent to the server. A chain is measured to its nearest branch.
  - Area words live in `lib/place-areas.ts`, the one area table, which gained Westside, South Bay, Eastside, DTLA, East Bay, Marin, wine country and the Peninsula. The place lookup reads the same table, so a note that names one of those areas now proves an address in it; it still only ever says yes.
  - `node scripts/search-check.mjs` asks a fixed list of questions and prints what each finds. Checked on her 414 places: "jian bing in rowland heights" 1, "chinese food near me" 48, "restaurant cafe in san gabriel valley" 11, a nonsense word 0.
  - Not checked: Near me with a real location (the test browser has none). The location-off path was checked: it says so and shows every match.

## 2026-10-02

- `11:35am` **A live copy of Around Town for the phone, so its own saves do not look lost** - the Sunzzari app saves "Want to Try", "Been There" and reviews to Notion itself, then reads Around Town back from `/api/around-town`. That route is cached, and the first request after a quiet spell is handed the old answer: checked today, it was serving one 64 minutes old. A review saved on the phone would have looked unsaved on the next open. New `GET /api/around-town/live` reads Notion on every request and is never cached. It needs the same proof as the edit routes (the app's Notion key, or the passcode), because every request costs Notion reads. The cached public route stays as the phone's fallback and for app builds already installed. Both routes are built by one function, `aroundTownPlaces()` in `lib/aroundtown.ts`, so they cannot answer differently. The website's own `/around-town` page is unchanged and can still be a few minutes behind a phone edit.
- `pushed` **The place lookup no longer offers venues that only share a street name** - seen on the phone: "Find it" for "The Alley" offered two unrelated restaurants on streets called "Alley". A candidate's own name now has to share a real word with the place asked for; otherwise the lookup says there are no matches and the street address can be typed. Changes the phone's Find it too, with no app release.
- `pushed` **A save now refreshes what the phone reads, not only the web page** - `/api/places` was refreshing `/around-town` but not `/api/around-town`, so after its own save the phone would have shown the old places for up to five minutes.

## 2026-09-30

- `7:55pm` **One location system for the website and the phone: saved pins, a free lookup, no Google** - Elisa: "the overall goal is to make the locations on my app and web app functional (these two things should be synced in terms of function)" and "why are the travel map and sunzzari travel maps so diffuse? the same data is used for both and the same features should be used for both". Everything about where a place is now lives once, here on the server, and both apps draw the answer. This replaces the Google lookup a cloud session added earlier today (never merged), which billed per search and needed the switched-off Geocoding API to draw a single pin.
  - **Pins are saved in Notion.** Restaurant Guide, Activities and Trip Items carry `Address`, `Latitude`, `Longitude` and `Other Branches` (a chain's other branches, one `address | lat, lng` per line). `lib/saved-pins.ts` is the only reader and writer. A saved pin wins; `data/geocache.json` is the fallback for older trip items; nothing else.
  - **Google Geocoding and Google Places are deleted, not disabled.** `lib/geocode.ts` is now a read of the saved pin and the saved table with no network call, so no setting can bring the bill back. `npm run geocache:fill` is gone with it. (The map tiles still use the Maps JavaScript key.)
  - **Free lookup** in `lib/place-lookup.ts`: OpenStreetMap search plus the US Census geocoder, fenced to the place's own area, ported from the scripts that checked the first 384 pins. A city or street is never a place; a restaurant must be food; `confident` also needs a name match in the named neighborhood. `lib/place-areas.ts` translates her area words ("WeHo", "626", "The Valley") to the cities an address names.
  - **Around Town editing (kept from the cloud branch, per Elisa)** now saves the address AND its pin through `/api/places`, re-checking the pin against the place's area on every save. Viewing stays public; saves and lookups need `AROUND_TOWN_PASSCODE` from the website (**must be set on Vercel**), or, from the Sunzzari app, the Notion key the app already carries, which the server accepts only if Notion says that key can open the Restaurant Guide (Elisa, 2026-10-01: "use the notion key"; no extra setting). A save from the app runs as the app's own key, never the server's, so Notion enforces what that key may do and a read-only key cannot write through here. The key lives for one request: never stored, never logged.
  - **A neighborhood is her label, not a boundary** (Elisa, 2026-10-01: "i think you are interpreting neighborhoods wrong. all those addresses are correct"). A street address that lands in the place's LA or Bay box is accepted; the neighborhood only tells a chain's same-named branches apart when nobody is there to pick, and a note naming several areas ("Fairfax / Pacific Palisades") is checked against each one. "Suite 130" is dropped before geocoding.
  - **"Find it"** on every "Not on the map" row opens the lookup for that place.
  - **Every branch of a chain gets a pin** (her request), drawn AND framed by `TripMap`, the one map, so trips and Around Town both get it: searching a chain fits all its branches inside the area, and a branch outside it (San Diego) stays on the map without stretching the frame. A moved pin now moves its marker.
  - **For the phone:** `GET /api/around-town` (places, pins, branches, colours, areas) and `GET /api/trips/[tripId]/pins`. The Sunzzari app reads these instead of working the same things out in Swift.
  - Map credit line added for OpenStreetMap, as its licence asks.
  - Also carries the paused 2026-09-15 "LA proper" fit (`fitAreaContains`): a fit on LA no longer stretches to San Diego or Orange County.

## 2026-09-14

- `5:58pm` **The changelog moved out of the README into this file, and a hook now enforces it** - the README had grown to 212 lines, ~190 of them changelog, so the setup information Cathy needs was buried under six months of history. The changelog is now `CHANGELOG.md` (moved verbatim, nothing reworded or dropped), the README is a short map, and new `CONTRIBUTING.md` covers clone, keys, `npm run build`, and the fact that a push to `master` deploys production with no staging gate. `.githooks/pre-push` refuses a push that changes `app/`, `components/` or `lib/` without touching this file - turn it on with `git config core.hooksPath .githooks`. Same setup now exists in `sunzzari-app`, whose changelog had gone unwritten for 41 commits because nothing checked.

- **A fit never spans LA and the Bay** - Elisa: "id never want to fit all between sf and la. id fit all within one area but not all areas." `TripMap` gained an opt-in `fitScopeIds`; undefined fits everything, which stays right for a trip whose items are all in one place. Around Town scopes it to one area: her explicit LA / SF Bay chip if set, otherwise whichever area holds more of the pins on screen. Pins outside that area stay on the map and stay clickable, they just never stretch the frame. An empty scope falls back to every pin rather than leaving the map unframed while coordinates are still arriving.

- **Around Town is a page here now, on the trips' own map** - `/around-town`, linked from home, with LA / SF Bay, Restaurants / Activities, Want to Try and Haven't Tried toggles, a search box, the preference legend from the phone, and the not-on-the-map list. Around Town places have no dates and never will, so there is no day strip and no Up Next; where it is, what it is, and whether we have been are the only axes.
  - `lib/aroundtown.ts` returns **`TripItem`s**, not a type of its own, so `TripMap`, the clusterer, the InfoWindow and the unmapped list all work with no new code. The Around Town-only fields - preference, kind, been-there, want-to-try - ride alongside in `meta` keyed by id. `TripMap` gained `styleFor` and `defaultCenter`, both opt-in; trip rendering is unchanged.
  - `ItineraryClient`'s "Not on the map" block is now `components/UnmappedList.tsx` and both pages render it. One list, so a fix reaches both.
  - **`lib/aroundtown-shared.ts` exists for a build reason, not a style one.** `lib/aroundtown.ts` imports the geocoder, which reads `data/geocache.json` with `node:fs`; a client component importing a single colour constant from it drags Node into the browser bundle and Turbopack fails the build. Types, colours and the pure region rules live in the shared module. Client code imports that one only.
  - The region word lists and the two coordinate bounding boxes are ported verbatim from `Sunzzari/Models/AroundTownItem.swift`, so the phone and the web admit and reject the same rows.
  - Restaurant Guide is database `9078462d-842a-4233-82d9-dbd07014782b`. The id in the Notion STRUCTURE doc is the PAGE id and `databases.retrieve` on it fails.

- **`REQUEST_DENIED` is a refusal about the project, so stop asking** - it was treated as an ordinary miss. It is correctly never cached (a disabled key must not poison the table with permanent nulls), but nothing stopped the run either, so the caller's second attempt asked again and one cache-filling build issued **1734 refused requests** while writing nothing to the table and finishing with a clean "build succeeded". Refused requests are not billed, so this cost nothing; the shape was the problem, a failure wearing a success. The first `REQUEST_DENIED` or `OVER_QUERY_LIMIT` now hard-stops every further lookup in the process and says so once, with the fix. 1734 requests became 23, one per build worker. The no-caching rule is unchanged.
  - Also: Around Town asked Google the same question twice per row whenever dropping the neighbourhood produced the same query string, which it does for most activities. It now skips an identical second attempt.

- **The blank-Location rule let in eleven Chinese restaurants** - a restaurant row with no `Location` was admitted as an Around Town place if it had any `Neighborhood` at all, and eleven rows carry a blank Location with a Chengdu or Shanghai neighbourhood. They never showed, because the LA/Bay coordinate box kept them off the map and nothing listed the rows the map could not place. The phone grew that list the same day, so the rule is tightened in both clients: a blank Location needs a neighbourhood that itself reads as LA or the Bay, which still admits "Rokusho" on "Hollywood". 421 candidates became 410.

- **Known, needs the Cloud console**: the Geocoding API is still deactivated on the project, so `/around-town` currently shows **0 pins and all 410 places under "Not on the map"**. Enable Geocoding API, `npm run geocache:fill` (~600-700 requests, about $3.50), commit `data/geocache.json`, switch it back off. The iOS app is unaffected; it geocodes on-device.

## 2026-09-08

- `6:20pm` **The map is back with the Geocoding API left switched off** - the table shipped empty, so every one of the 668 items was listed under "Not on the map". Nothing had to be re-bought: `next build` stores every fetch response under `.next/cache/fetch-cache`, and the builds that ran up the bill left 1,472 Google Geocoding responses sitting there. `scripts/recover-geocache.mjs` reads them back out - no network, no key - and rebuilds `data/geocache.json`: 1,176 coordinates, 46 country lookups, and 217 places Google refused or placed in the wrong country, stored as `null` so they are never asked about again. **602 of 668 items place, 90%**, which is the same coverage the live map had before any of this (Vienna is 94/101 in both). `scripts/geocache-coverage.mjs` prints that table from the file alone.
  - The cache key is now the QUERY STRING rather than venue-and-city separately. Same identity, since the two are always joined the same way, but it is the shape that appears in an `address=` parameter - which is what made the recovery possible at all. Worth keeping for the next time a table has to be rebuilt from a record of past requests.

- `5:47pm` **$97 of Google Geocoding in two days - the cache was a service that had been deleted** - the coordinate cache was a Redis Cloud instance whose host no longer resolves in DNS (`NXDOMAIN`). `withRedis` swallowed the failure by design so the app would survive a cache outage, so every read missed, every miss called Google, and nothing anywhere counted. Eleven production deploys in two days, each prerendering seven itinerary pages over all 668 trip items, at up to two paid requests per item. Two other paths made it worse: `/api/webhook` was public and fired a full 668-item sync on ANY Notion page event (its database allowlist was computed and then never applied), and `/api/geocode` is public with no cap.
  - **The cache is now a file in this repo**, `data/geocache.json`, static-imported. A coordinate for a named place never changes, so this was never really a cache - it is a lookup table that happens to be filled by an API. A file cannot be deleted out from under the app, costs nothing, needs no credentials, and shows up in `git diff`.
  - **A production build can no longer call Google at all.** That single gate is what killed the $20-per-deploy class. Runtime lookups are capped per process (`GEOCODE_LIVE_BUDGET`, default 40), logged individually, and killable with `GEOCODE_DISABLED=1`.
  - **Failures are cached too.** A place Google cannot resolve, or resolves into the wrong country, stores `null` and is never asked about again. Transport failures and `REQUEST_DENIED` are NOT stored, so a disabled API key cannot poison the table with permanent nulls.
  - **The webhook no longer fans out to sync.** It acknowledges and drops; pages already revalidate from Notion every 60s, so a Notion edit still reaches the map without anyone paying per edit for it.
  - To fill the table: enable the Geocoding API, run `npm run geocache:fill` locally, commit `data/geocache.json`. Upper bound for the current 668 items is 888 requests (~$4.44); after that the app needs the API only for items added later.

- `8:45am` **Never geocode a place into the wrong country** - the Vienna trip had a pin in Adelaide, South Australia. "Mozart Dinner Concert" has a blank leg, so its venue "Baroque Hall - St. Peter restaurant" went to Google with no geography attached and nothing on the way back checked the answer. Three guards, all in `lib/geocode.ts` so the iOS app gets them by calling the same endpoint: every lookup is anchored to a country (leg city, else the trip's own location) and constrained with `components=country:XX`; the trip location picks the country and never enters the query text, because "Park Hyatt Vienna, Salzburg + Vienna, Austria" resolves to plain Vienna while the same name constrained to AT is Am Hof 2; and an answer made only of area types is rejected, because a constrained query that finds nothing hands back the city named in the query, which is how "Shibuya Crossing" resolved to Vienna. Vienna went from 100 pins including one in Australia to 94 pins all in Austria, with 7 reported as having no location rather than faked.
- `8:45am` **The itinerary opens on the whole map, not on today** - it opened pre-filtered to today, so a trip with nothing scheduled showed an empty day and the day decided what the map showed. Now it opens on All days and Today is a chip. On All the pool is every item still in play instead of the union of the day plans: an item with no date AND no leg belongs to no plan and could never reach the map. The day panel is untouched. Items the map cannot place are listed under it instead of only being counted.


## 2026-09-06

- `10:55pm` **Fix: items with no venue were never really geocoded** - callers did `geocodeVenue(venue, city) ?? geocodeVenue(name, city)`, but a BLANK venue does not fail: it geocodes the bare city and returns the city centre. So the `??` never fell through and the item's own name was never looked up. Every China 2027 item has a blank `Provider / Venue`, so all 62 collapsed onto three city-centre pins. New `geocodeItem()` tries address, then venue, then name, and `geocodeVenue` now refuses a city on its own. China went from 0 usable pins to 60, with 2 reported as unlocatable rather than faked.
- `10:55pm` **Trips with no dates now group by leg** - nothing gets a date without Elisa's approval, so a trip she has not scheduled yet has zero dated items. `groupDays` returned `[]` for those, which collapsed the page: no chips, no list, and a map on its fallback centre (China rendered over Tokyo). `groupLegs` buckets by leg instead, so an all-candidates trip is still fully usable.

- `9:20pm` **Ask about this trip** - a write-in on the itinerary. "Where should I eat that's close to Main Street?" is answered from the places already on the trip, never from the internet, and the items it names are the only ones left on the map until you clear it.
  - Uses NO new API key. It posts through `sunzzari-backend/api/analyze`, the same authenticated proxy the iOS app uses, so the Anthropic key stays in exactly one place and rotating it is one change. This deployment holds only `SUNZZARI_PROXY_SECRET`.
  - Bug caught by testing the route rather than trusting it: the reply was read from `content[0].text`, but the model returns a thinking block first, so a perfectly good answer came back as "No answer came back". It now takes the first text block.

- `8:40pm` **Status toggles, and the day panel now honours the filters** - a second chip row filters by Confirmed / Assigned / Reservation Pending / Shortlisted / Researching, showing only the statuses actually present. The bigger fix is that the map and the day panel now share ONE predicate: before this, toggling Restaurant filtered the pins and left the list showing everything, which made the filters look broken.

- `8:05pm` **Finished days dim, in the trip's timezone** - an item goes dim and struck through only when it is `Confirmed` and its day is over. Assigned and Shortlisted never dim; a plan is not evidence it happened. Day boundaries resolve from a new `Time Zone` property on the trip (IANA id), not from the browser, because checking the plan from LA the night before a flight gives the wrong day. Blank falls back to the device zone.

- `6:55pm` **Itinerary is now a map** - `/[tripSlug]/itinerary` is a map-first day view: "All days" plus one chip per day, type chips for only the types actually present, a large map (beside the day panel on a laptop, above it on a phone), and the panel keeping still-needs-booking, sleeping-tonight and the timeline with notes and confirmation numbers. Reuses the existing `TripMap`, so clusters expand on click.
  - **The zero-JS design is retired**, and it retired itself: it existed so the Sunzzari webview could cache this HTML for offline, and the iOS app now has a native Today screen with its own map and disk cache. Consequently the app's itinerary viewer now loads the live URL instead of a saved HTML string, which would have rendered as a dead page with no map.
  - Supersedes the 5:15pm entry below, which lasted about ninety minutes.

- `5:15pm` **"If you have time" regrouped by type** - the flat wall of pills is gone. Candidates now list one row per type (Restaurant / Activity / Car Rental) with a "See these on the map" link to the trip's map page. The Sunzzari app got a real inline map for this; the itinerary page deliberately did NOT, because it has to keep working with no JavaScript and no signal, where a Google map is just a blank box.

- `12:45pm` **Itinerary rebuilt as a during-the-trip day view** - `/[tripSlug]/itinerary` now opens on TODAY instead of dumping the whole trip as one scroll. Per day: what still needs booking, where you are sleeping tonight, the day's items in time order with notes, addresses and confirmation numbers, the "if you have time" pool, and a next-day preview. A day switcher runs along the top and "Whole trip" still shows everything at once.
  - **Zero JS dependency, on purpose.** The Sunzzari app fetches this page and re-renders it with `loadHTMLString` for offline use, where Next's JS chunks are gone. Every day is server-rendered up front, day switching is radio inputs plus CSS sibling selectors, and one small INLINE script picks today's chip using the device's date (Vercel runs UTC, so at 6pm in Park City the server already thinks it is tomorrow). If that script never runs the server default stands and the page still works.
- `12:45pm` **New Notion fields surfaced** - `Confirmation #` and `Booked Via` existed in Trip Items and were displayed nowhere; both now render on the item. Added `Time` (free text: `9:30am` or `morning`, both valid, blank valid) and `Address` (drives the map link, and beats a geocode when present).
  - A rough time renders as the WORD ("Morning"), never as the clock time it was anchored to for sorting.
- `12:45pm` **`/today`** - a stable bookmark that redirects to whatever trip is running, so the URL never changes mid-trip. The home page also pins the live trip above the grid.
- `12:45pm` **Live trip detected by DATE, not status** - Park City was mid-trip on Sep 6 with its Notion Trip Status still reading "Planning". Nothing flips a trip to "In Progress", so anything keying off status showed no live trip while she was standing in it.
- `12:45pm` **Fixes** - `TripStatus` was missing `Cancelled`, so cancelled trips rendered with the amber Planning badge. Removed the retired Trip Newsletters read path, which was costing a Notion round trip on every trip page load.

## 2026-07-09

- `4:16pm` **Itinerary revalidate 3600s -> 60s** - the "live" itinerary was ISR-cached for an hour (stale-while-revalidate, so worst case two opens over an hour to see a Notion edit); now matches the trip map page's 60s so mid-planning edits appear within about a minute.

## 2026-06-07

- `11:25am` **Live itinerary route** - added `/[tripSlug]/itinerary`, a server-rendered day-by-day plan read straight from Notion (revalidated hourly). Time slots on Confirmed/Assigned/Reservation-Pending items, deterministic Google Maps links (precise pin from the shared geocode cache, flagged name-search fallback otherwise). Opened from the Sunzzari app trip page and cached there for offline. Replaces the retired per-day newsletter system.

## 2026-03-21

- `12:00pm` **Sync with new Notion DB status schema** - Cathy
  - Added `Assigned` (blue) and `Reservation Pending` (orange) as first-class statuses in filter chips and sidebar borders
  - Added `assignedToDate` field (reads `Assigned to Date` from Notion); used as primary itinerary date throughout (date filter, sort, display) with fallback to legacy `Date` field

## 2026-03-09

- `7:15pm` **Warm Wanderer design refresh** - Cathy
  - Typography: DM Serif Display for titles/headings, DM Sans for body text (loaded via next/font)
  - Home page: amber accent bar under header, staggered fade-up card animations, cards hover with translateY lift, circular arrow button glows amber on hover, Planning badge now amber-tinted
  - Trip view: serif font for trip name header and info window place names, search focus glows amber, sidebar selected item border amber, map controls hover amber, back arrow hovers amber
  - Global: film grain texture overlay, warm ambient radial glow from bottom-left corner
  - Bottom sheet detail title uses serif font, info window uses DM Sans body font

## 2026-03-06

- `5:00pm` **Fix recenter button** - Cathy
  - Recenter now always fits visible pins without biasing toward user location
  - Filter changes (date, legs, Near Me) include user location when appropriate

- `4:30pm` **Dark theme bottom sheet** - Cathy
  - Bottom sheet now matches the rest of the app with `gray-800` background
  - Dark card-style list items, white text, dark detail view
  - Handle bar, badges, and buttons all dark-themed

- `4:15pm` **Unified top bar color** - Cathy
  - Safe area, header, toolbar, and day timeline all use solid `gray-800` - one seamless bar from status bar to map edge

- `4:00pm` **Cache cover images + fix status bar** - Cathy
  - Service worker now caches Notion cover images (cache-first) so they load instantly on repeat visits

- `3:30pm` **Near Me shows only nearby pins** - Cathy
  - Filters to pins within 5km of your location and centers map on you
  - List and map only show what's actually close by

- `3:20pm` **Near Me centers map on your location** - Cathy
  - Tapping Near Me now fits the map to show both your location and nearby pins

- `3:10pm` **Fix status bar color mismatch on map view** - Cathy
  - Trip page wrapper now uses `bg-gray-900` to match the header instead of inheriting `bg-gray-950` from body

- `3:00pm` **iOS status bar blends with page** - Cathy
  - Status bar now uses black-translucent style so page background extends behind it
  - Safe area insets respected on home page and trip header

- `2:45pm` **Fix date chips invisible in bottom sheet** - Cathy
  - DayTimeline now has light/dark variants - light for white bottom sheet, dark for toolbar

- `2:30pm` **Map centers on date-filtered pins** - Cathy
  - Selecting a date now auto-fits the map to show only that day's markers

- `2:15pm` **Remove sort picker from toolbar** - Cathy
  - Removed Type/Date/Priority segmented control from map view search bar

- `2:05pm` **UI redesign - rich/immersive dark theme** - Cathy
  - Home page: trip cards now show Notion cover images with gradient overlay, 3:2 aspect ratio, frosted glass status badges, photo zoom on hover
  - Home page: header pinned at top, trip cards scroll independently
  - Trip view: dark glass-morphism toolbar, header, sidebar, legend, and map buttons - the map is the hero, chrome floats over it
  - Sidebar: dark background with colored accent bars per type group
  - Day timeline: dark chips with pulsing blue today dot
  - Bottom sheet: card-style list items with rounded corners, colored type header strip on detail view
  - Filter chips glow when active

- `11:30am` **Offline support upgrade** - Cathy
  - Service worker now uses stale-while-revalidate for API routes
  - App shell (home, manifest, icons) pre-cached on install
  - Amber "You're offline" banner appears when connection is lost

- `11:20am` **Leg-based auto-bounds** - Cathy
  - Map automatically zooms to fit pins when you toggle a leg/city filter
  - Clears back to all pins when filter is removed

- `11:00am` **Day-by-day timeline** - Cathy
  - Scrollable date chip bar replaces the old Today button
  - Tap a date to filter map + list to that day, tap again to clear
  - Today's date gets a blue accent dot
  - Shows on desktop above sidebar and inside mobile bottom sheet

- `10:40am` **Sort options** - Cathy
  - Segmented picker in the search bar: Type, Date, Priority
  - Hidden when near-me is active (distance sort takes priority)
  - Sidebar renders a flat list when sorting by date or priority

- `10:20am` **Marker clustering** - Cathy
  - Dense pin areas now group into blue cluster circles showing counts
  - Zoom in to break clusters apart into individual pins
  - Uses imperative markers with `@googlemaps/markerclusterer` to avoid conflicts with React-managed markers

## 2025-03-05

- **Clean up map controls** - Cathy
  - Removed street view, satellite toggle, and Google's fullscreen button
  - Moved zoom controls to top-left so they're not blocked by the bottom sheet

- **True fullscreen map mode** - Cathy
  - Fullscreen button now hides the trip header bar too (not just filters/sidebar)
  - Removed map/satellite toggle for cleaner UI

- **Fix legend overlapping bottom sheet** - Cathy
  - Legend now sits above the collapsed bottom sheet on mobile

- **Fix bottom sheet swipe gestures on mobile** - Cathy
  - Added touch drag handling with velocity-based snap detection
  - Swipe up/down now properly controls the sheet instead of moving the map

- **Add dino app icons for PWA install support** - Cathy
  - Added 192px, 512px, and Apple touch icon
  - App is now installable on iOS and Android home screens

## Earlier (by Elisa)

- **Search auto-opens sheet, map fitBounds on load, bottom bar tappable**
- **Near me sort, walking directions, and PWA offline support**
- **Search, Today filter, mobile bottom sheet, and enhanced InfoWindow**
- **Neighborhood labels for single-leg trips**
- **Clickable legend type filters and redesigned landing page with gradient cards**
- **Leg filter for trip view**
- **Sidebar with Google Maps links**
- **Status filter toggles**
- **Initial commit - travel map app with Notion integration and Google Maps**
