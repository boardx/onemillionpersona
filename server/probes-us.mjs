// Interviewer prompts paired with fictional counterexamples, never transcripts.
export const usProbes = {
 'US-0243': {
  question:'How did you tell which estimate the next shift was working from?',
  reply:'I heard them read the first time back to me, even though the revision showed as delivered on my screen.',
  verify:'Hand off a mock change between shifts. Ask both teams which time they would act on and why.',
 },
 'US-0299': {
  question:'Which detail determined the dock time after the two messages came in?',
  reply:'We followed the last one we received. The timestamp inside the message showed it was actually sent first.',
  verify:'Reverse the arrival order on two sample alerts and compare the slot the dispatcher selects.',
 },
 'US-0015': {
  question:'What did you use to tell the stops apart when you resumed the route?',
  reply:'Both names matched. The route number and the cross street were the only details that told me which one to move.',
  verify:'Offer two mock stops with the same nickname. Note which fields the dispatcher checks before confirming.',
 },
 'US-0048': {
  question:'What did you know about the places your coworker had already checked?',
  reply:'I knew someone had started looking. I did not know which shelf they had checked until we met there.',
  verify:'Have two clerks mark searched areas on separate blank floor plans, then check for overlaps and missed areas.',
 },
 'US-0159': {
  question:'What happened between finding the alternative and being able to hand it over?',
  reply:'The clerk had it on the counter, but the person who could approve the swap was helping someone else.',
  verify:'On a mock handoff timeline, mark when an item was found and when a replacement could be released.',
 },
 'US-0035': {
  question:'How did you decide whether the pair on the shelf was available?',
  reply:'The size matched the label. Only the hold slip in the box showed that I could not release it.',
  verify:'Compare mock stock counts and reservation slips for the same size. Ask which pairs can leave today.',
 },
 'US-0078': {
  question:'How did the two teams arrive at a final interview time?',
  reply:'Both teams found the same gap. It stopped working for mine when the other team booked our shared interviewer.',
  verify:'Use overlapping mock calendars and ask two schedulers to reserve the same interviewer independently.',
 },
 'US-0140': {
  question:'How did you check the date each person would actually see?',
  reply:'We agreed on the hour. I noticed the panel was on a different day only when I switched the calendar view.',
  verify:'Show the same mock slot in two local zones and ask for the day and time on each side.',
 },
 'US-0054': {
  question:'What was still on the calendar after the replacement was accepted?',
  reply:'Both events were there. Accepting the new one had not removed the old invitation.',
  verify:'Move a mock invitation and ask a panelist to point out every remaining event and meeting link.',
 },
 'US-0069': {
  question:'How did you decide what work could still happen that day?',
  reply:'I could clean up the bench, but I could not plan another repair without a time for the part.',
  verify:'Compare a date-only notice and a delivery window. Ask what work, if any, the recipient would book.',
 },
 'US-0075': {
  question:'Which pickup hours could you use around your review?',
  reply:'The package could be picked up that day. By the time I was free, the desk would already be closed.',
  verify:'Place sample desk hours beside a fictional meeting calendar. Ask the recipient to identify a feasible trip.',
 },
 'US-0082': {
  question:'Which changes were still available when you opened the notice?',
  reply:'The message arrived before the cutoff, but by my break the button was gone. I could only view the updated day.',
  verify:'Mark send, open and cutoff times separately on a sample notice. Check which actions remain at each point.',
 },
 'US-0034': {
  question:'What did you ask on the phone before making another trip?',
  reply:'The first person read the same status I could see. I asked someone at the counter to check for the bag itself.',
  verify:'Use two mock updates, one from the order system and one from the counter. Ask what would justify another trip.',
 },
 'US-0040': {
  question:'When could you next get to the counter compared with the hold deadline?',
  reply:'I could make it after my shift. The noon hold gave me more time on paper, but none when I could actually leave.',
  verify:'Put a sample hold deadline beside a shift schedule and ask for the earliest possible return.',
 },
 'US-0062': {
  question:'What did you compare before deciding about the replacement?',
  reply:'The overall width looked right. I measured the gap between the holes and saw it would not fit the frame.',
  verify:'Provide two mock brackets of equal width with different hole spacing. Ask which measurement decides fit.',
 },
 'US-0019': {
  question:'How did you choose the two times you sent back?',
  reply:'I checked when lab ended and how long it took to get somewhere quiet. The first open slot was too close.',
  verify:'Ask the applicant to mark usable times on a mock class calendar, including the walk to a quiet space.',
 },
 'US-0146': {
  question:'Which clock did you rely on after spotting your old city?',
  reply:'I compared the invite with the local time on my phone. The event looked fine until I checked the calendar zone.',
  verify:'Open a sample invitation with a stale home zone. Ask the applicant to show when they would join locally.',
 },
 'US-0277': {
  question:'Once you had the local time, how did you decide what to move?',
  reply:'I had converted it correctly. The whole group was presenting then, so I asked to move the interview.',
  verify:'Place the converted slot on a mock group schedule and ask what still prevents attendance.',
 },
}
