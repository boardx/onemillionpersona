// Read only "ask" aloud. The other fields guide the researcher, not the participant.
// These are recruitment prompts for fictional cases, never evidence of an interview.
export const usScreeners = {
  'US-0243': {
    ask: 'What was your role the last time a delivery time changed near the end of a shift?',
    pass: 'They passed a revised arrival time to the next shift or checked which time the incoming crew had.',
    redirect: 'Recruit a dispatcher who handled the shift handoff for a late delivery.',
  },
  'US-0299': {
    ask: 'What did you do with the last set of delivery alerts you got about a rerouted truck?',
    pass: 'They compared updates for the same truck and chose an arrival time for the dock schedule.',
    redirect: 'Recruit someone who used the alerts to assign or adjust an unloading slot.',
  },
  'US-0015': {
    ask: 'What part did you play the last time a route change affected a scheduled stop?',
    pass: 'They matched the stop on two dispatch sheets and updated its arrival time.',
    redirect: 'Recruit the dispatcher who updated the schedule for the receiving crew.',
  },
  'US-0048': {
    ask: 'What did you do the last time a shopper asked for help with a pickup order?',
    pass: 'They looked for a missing item and can describe where they checked at the store.',
    redirect: 'Recruit a store employee who took part in the search for a pickup order.',
  },
  'US-0159': {
    ask: 'What was your role the last time a store you worked with ran out of a pickup item?',
    pass: 'They watched a clerk offer a substitute in person and can describe how the shopper responded.',
    redirect: 'Recruit a firsthand observer for this case. For approval decisions, recruit the person who made the call.',
  },
  'US-0035': {
    ask: 'What did you do the last time a customer came to pick up shoes at your store?',
    pass: 'They checked whether a pair in the requested size was available to give to that shopper.',
    redirect: 'Recruit the associate who checked the exact size against stock or existing holds.',
  },
  'US-0078': {
    ask: 'What role did you play the last time two hiring teams needed the same interviewer?',
    pass: 'They compared schedules for both teams and chose which panel to book or move.',
    redirect: 'Recruit the coordinator who booked the shared interviewer for one of the teams.',
  },
  'US-0140': {
    ask: 'What did you handle the last time your hiring team moved an interview across time zones?',
    pass: 'They checked the local date and time for people in different time zones before confirming a new slot.',
    redirect: 'Recruit the scheduler who worked out the new time for both sides.',
  },
  'US-0054': {
    ask: 'What was your part in the last schedule change for a hiring panel?',
    pass: 'They canceled the original meeting or sent the revised invitation to the panel.',
    redirect: 'Recruit the organizer who managed the calendar invitations for the change.',
  },
  'US-0069': {
    ask: 'How did you plan the work the last time you ordered a part for a home repair?',
    pass: 'They used a delivery delay update to decide which repair work to start or put off.',
    redirect: 'Recruit the person who planned the repair while waiting for the delayed part.',
  },
  'US-0075': {
    ask: 'What did you do the last time you expected a package on a day you had a client meeting?',
    pass: 'They weighed a revised delivery window or pickup hours against their own client meeting.',
    redirect: 'Recruit a recipient who planned around a delayed package and a client appointment.',
  },
  'US-0082': {
    ask: 'What did you do the last time you saw a delivery update on a day you worked a shift?',
    pass: 'They checked what delivery options were still available when they read a delay notice.',
    redirect: 'Recruit the shift worker who had to decide what to do about the late package.',
  },
  'US-0034': {
    ask: 'What did you do after your last trip to the store to pick up an order?',
    pass: 'They left without an order marked ready and weighed whether to drive back for it.',
    redirect: 'Recruit the shopper who made the trip and decided whether to return.',
  },
  'US-0040': {
    ask: 'How did you handle your last store pickup on a workday?',
    pass: 'They decided whether to wait for a missing order or come back based on their shift schedule.',
    redirect: 'Recruit a shopper who weighed waiting at the counter against getting to work on time.',
  },
  'US-0062': {
    ask: 'What did you do at the counter the last time you went to pick up a repair part?',
    pass: 'They checked the fit of a substitute offered at pickup before deciding whether to take it home.',
    redirect: 'Recruit the shopper who evaluated the replacement part at the counter.',
  },
  'US-0019': {
    ask: 'How did you respond to the last interview time a recruiter suggested while you were in school?',
    pass: 'They worked out the local time, checked it against a class or lab, and proposed another slot.',
    redirect: 'Recruit an applicant who suggested a different interview time to work around class.',
  },
  'US-0146': {
    ask: 'What did you do about your last job interview invitation after moving to a new city?',
    pass: 'They checked which time zone applied to the revised invitation to figure out when to join locally.',
    redirect: 'Recruit an applicant who worked out the new start time after relocating.',
  },
  'US-0277': {
    ask: 'What did you do the last time a recruiter in another time zone moved your job interview?',
    pass: 'They compared the new local time with a group presentation and decided which commitment to move.',
    redirect: 'Recruit the applicant who handled the conflict between an interview and a group project.',
  },
}
