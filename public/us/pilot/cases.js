// Fictional rehearsal prompts. No claims about real people or observed results.
export const pilotById = {
  'US-0243': {
    question: 'On the last reroute, who confirmed the final arrival time with the depot?',
    evidence: 'Check the last revision against the time the receiving shift used.',
    reject: 'Pause if a shift acts on an outdated arrival time.',
    answer: 'I would assign one dispatcher to confirm the last update with the depot. If the driver gave us the wrong estimate, a faster handoff would still leave the dock waiting.'
  },
  'US-0299': {
    question: 'When two updates arrived out of order, which one changed the unloading plan?',
    evidence: 'Replay two reversed revisions. Compare the chosen slot and duplicate alerts.',
    reject: 'Stop if an older alert overwrites a confirmed correction.',
    answer: 'I would replay a detour with the second alert arriving first. If the older alert then replaces the correction, I would keep manual confirmation even if messages arrive faster.'
  },
  'US-0048': {
    question: 'Where did the last unfilled pickup order get stuck?',
    evidence: 'Compare shelf counts, reserved stock and duplicate searches on similar shifts.',
    reject: 'Pause if a shopper is sent to collect unavailable stock.',
    answer: 'I would assign pickup zones and check the last item against the reservation list. If our stock record was wrong, faster searches would still send the customer home empty-handed.'
  },
  'US-0159': {
    question: 'What happened the last time a shopper could not find the requested item?',
    evidence: 'Compare accepted substitutes with the original request and any later returns.',
    reject: 'Stop if an unapproved substitute is handed over.',
    answer: 'I would try a paper substitute card beside the usual catalog. Fewer handoffs would mean little to me if customers took home the wrong size and came back to return it.'
  },
  'US-0078': {
    question: 'Who noticed the last unused interview slot, and when could someone else book it?',
    evidence: 'Compare unused slots and wait times by team for the same scheduling window.',
    reject: 'Pause if a team loses a confirmed interview slot.',
    answer: 'I would reserve a few interview slots and release unused ones at a fixed time. I would pause if our average wait fell only because another team lost its confirmed slots.'
  },
  'US-0140': {
    question: 'How did you work out the local start time on the last interview invitation?',
    evidence: 'Use fictional dates across a daylight saving change. Compare times entered by both sides.',
    reject: 'Stop if the candidate and panel receive conflicting start times.',
    answer: 'I would try single-zone and dual-zone invitations using fictional dates. If fewer people ask for help but more enter the wrong local time, I would revise the invite before expanding.'
  }
}
