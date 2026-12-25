// Fictional decisions for researchers. Each flip is a possible outcome to check in a real test.
export const usStarting = {
  'US-0243': {
    decision: 'Should we require the depot to confirm the ETA at shift change?',
    flip: 'The crew confirms the latest estimate, but the truck still misses its assigned dock slot.',
  },
  'US-0299': {
    decision: 'Should automatic detour alerts replace calls to the dock?',
    flip: 'An older alert arrives last and overwrites the new unloading time on the dock schedule.',
  },
  'US-0015': {
    decision: 'Should we copy arrival times between sheets by stop name?',
    flip: 'Two stops share a nickname, and the arrival time lands on the row for the wrong depot.',
  },
  'US-0069': {
    decision: 'Should we send a delay alert every time a carrier scans a part?',
    flip: 'Three scans give no delivery date, so the homeowner still puts off the repair.',
  },
  'US-0075': {
    decision: 'Should we offer same-day pickup for delayed packages?',
    flip: 'The pickup desk closes before the recipient finishes the client presentation.',
  },
  'US-0082': {
    decision: 'Should we add a link to change the delivery day in delay texts?',
    flip: 'The cook opens the link on the first break of the shift, after the deadline to reschedule.',
  },
  'US-0048': {
    decision: 'Should we assign each clerk a zone to search for pickup items?',
    flip: 'Clerks cover every zone once, but the receiving log shows the missing box never arrived.',
  },
  'US-0159': {
    decision: 'Should we give pickup clerks a catalog of substitutes?',
    flip: 'The clerk finds a match faster, but waiting for approval keeps the shopper there just as long.',
  },
  'US-0035': {
    decision: 'Should we show pickup stock by shoe size?',
    flip: 'The app shows one pair in the right size, but the clerk finds it on hold for another shopper.',
  },
  'US-0034': {
    decision: 'Should we resend the ready text after a failed pickup?',
    flip: 'The shopper drives back after the second text and the clerk still cannot find the order.',
  },
  'US-0040': {
    decision: 'Should we hold recovered pickup orders for an extra day?',
    flip: 'The extra day ends during the next shift, so the shopper still misses the pickup deadline.',
  },
  'US-0062': {
    decision: 'Should we suggest pickup substitutes from the same product line?',
    flip: 'The shopper compares two brackets from the same line and finds the mounting holes are farther apart.',
  },
  'US-0078': {
    decision: 'Should we release unused interview slots to all teams at noon?',
    flip: 'The same team loses its slot twice because its interviewer starts work after the cutoff.',
  },
  'US-0140': {
    decision: 'Should we show both time zones on revised interview invites?',
    flip: 'More panelists mark the wrong day with both dates on the invite than with just their local date.',
  },
  'US-0054': {
    decision: 'Should we use panel RSVPs to confirm a rescheduled interview?',
    flip: 'A panelist accepts the new interview but follows the old meeting link still on the calendar.',
  },
  'US-0019': {
    decision: 'Should applicants be able to offer two new interview times?',
    flip: 'The recruiter confirms only the hour, and the applicant books a time that still overlaps lab.',
  },
  'US-0146': {
    decision: 'Should we use the calendar time zone for interview reminders?',
    flip: 'After a move, the calendar still uses the old city and the applicant joins an hour late.',
  },
  'US-0277': {
    decision: 'Should we show local time before applicants accept a new slot?',
    flip: 'The applicant reads 9 a.m. Pacific correctly but still has to decline because of a group presentation.',
  },
}
