// Six independent fictional live calls. The same profiles have separate scheduling cases.
export const usVideo = {
  'US-0019': {
    task: 'Introduce myself to the recruiter at the start of a live video job interview.',
    signal: 'I can hear the recruiter, but a chat message says my greeting never came through.',
    alternative: 'Switch from the headset mic to the laptop mic and try a short greeting before starting the first answer.',
    disconfirm: 'A moving mic meter means the laptop picked up sound. The recruiter may still hear nothing.',
    answer: 'I would tell the recruiter in chat that I can hear them and switch mics. If they still hear nothing, I would ask in chat how to continue before describing my lab work.',
    probe: 'What happened when you first spoke to the recruiter on video?',
    preview: {
      moment: 'I switched mics during my video interview yesterday. The recruiter heard me the second time I said hello.',
      check: 'Ask the applicant which signs came from the laptop and which came from the recruiter.',
    },
    probeCase: {
      question: 'How did you know the second greeting got through?',
      reply: 'The green bar moved both times. Only the second time did the recruiter say they could hear me.',
      verify: 'Use a mock call with a moving mic meter and no reply. Ask what the applicant can tell from that alone.',
    },
    screener: {
      ask: 'How did you introduce yourself in your last live video interview for a job?',
      pass: 'They describe their own greeting and what they heard or saw from the interviewer in response.',
      redirect: 'Recruit an applicant who spoke to a recruiter on video, even if the call ended early.',
    },
  },
  'US-0146': {
    task: 'Show the recruiter two stages of a lab project during a live video job interview.',
    signal: 'I open the second photo on my laptop, but the recruiter is still asking about the first one.',
    alternative: 'Share the portfolio window and ask which step is on screen before explaining the change.',
    disconfirm: 'The right photo can be visible while the detail that distinguishes the steps is too small to see.',
    answer: 'I would ask which photo the recruiter sees before I explain the repair. If the new photo is up but the seam is too small to see, I would zoom in on it.',
    probe: 'How did you walk the interviewer through your lab photos on the video call?',
    preview: {
      moment: 'I shared a lab photo in my video interview last week. My next photo opened outside the window I was sharing.',
      check: 'Have the applicant switch between two sample photos and compare what each person sees.',
    },
    probeCase: {
      question: 'What did the recruiter see when you opened the second photo?',
      reply: 'They described the torn seam. I was looking at the repair in a new window, so I shared that one instead.',
      verify: 'Use two mock photos in separate windows. Ask a viewer to describe the seam after each change.',
    },
    screener: {
      ask: 'What did you present during your last live video interview as a job applicant?',
      pass: 'They describe a project they showed on the call and how the interviewer responded to it.',
      redirect: 'Recruit an applicant who walked an interviewer through a work sample on screen.',
    },
  },
  'US-0277': {
    task: 'Answer a question about my class team in a live video job interview after the sound cuts out.',
    signal: 'I hear the start of a question about a group project, then the picture freezes and I miss the last few words.',
    alternative: 'Repeat the part I heard and ask for the rest of the question before answering.',
    disconfirm: 'Even with clear sound, a question about the group may leave my own role unclear.',
    answer: 'I would repeat the part I heard about our class presentation. If I still could not tell whose work to describe, I would ask whether to cover my slides or the whole project.',
    probe: 'What did you hear when the interviewer asked about your class project on video?',
    preview: {
      moment: 'I missed a few words when my video interview froze yesterday. I asked the recruiter to repeat the question.',
      check: 'Ask the applicant to mark where the sound stopped and which words changed the answer.',
    },
    probeCase: {
      question: 'What changed in your answer once you heard the whole question?',
      reply: 'I was about to sum up our presentation. Instead I explained how I combined two drafts of the same slide.',
      verify: 'Read a sample prompt with and without the last phrase. Compare which work the applicant describes.',
    },
    screener: {
      ask: 'How did you answer questions about your experience in your last live video job interview?',
      pass: 'They recall a question from the interviewer and the part of their own work they discussed on the call.',
      redirect: 'Recruit an applicant who answered a live question about a project they worked on.',
    },
  },
  'US-0078': {
    task: 'Open a live video job interview with two other interviewers on the panel.',
    signal: 'Two panelists start talking as soon as the candidate finishes saying hello.',
    alternative: 'Introduce one panelist at a time and say who will ask the first question.',
    disconfirm: 'A clear speaking order still leaves the candidate guessing if the audio drops during introductions.',
    answer: 'I would pause the panel, introduce the first speaker and let them ask their question. If the candidate missed the handoff, I would repeat it before anyone else jumps in.',
    probe: 'How did your panel get from introductions to the first question on video?',
    preview: {
      moment: 'I paused our video interview yesterday when two panelists spoke at once. I asked the team lead to go first.',
      check: 'Use a mock panel opening and ask each person who they understood would speak next.',
    },
    probeCase: {
      question: 'What did the candidate do when the two panelists spoke at once?',
      reply: 'They asked which question to take first. I asked our lead to repeat hers and the other interviewer waited.',
      verify: 'Replay a sample introduction with overlapping voices. Note which question the listener hears in full.',
    },
    screener: {
      ask: 'What was your role at the start of the last video job interview your panel conducted?',
      pass: 'They describe leading the opening and handing the conversation to a panelist while the applicant was present.',
      redirect: 'Recruit the host who led the panel introductions on the live call.',
    },
  },
  'US-0140': {
    task: 'Resume a live video job interview after the candidate drops off mid-answer.',
    signal: 'The candidate rejoins, but the panel heard only the first half of the example.',
    alternative: 'Tell the candidate the last detail the panel heard and let them choose where to pick up.',
    disconfirm: 'One panelist may have missed more than the host, even when everyone is back on the call.',
    answer: 'I would tell the candidate where I lost the answer. If another interviewer missed an earlier step, I would ask the candidate to back up to that step before we move on.',
    probe: 'How did you pick up the interview when the candidate came back on video?',
    preview: {
      moment: 'I resumed a video interview last week after a disconnect. One panelist had missed the entire example.',
      check: 'Ask the host to mark the last part each panelist heard on a blank timeline.',
    },
    probeCase: {
      question: 'How did you decide where to resume the answer?',
      reply: 'I heard the problem but missed the fix. Our manager missed both, so I asked the candidate to start the example over.',
      verify: 'Give two mock panelists different parts of a sample answer and observe where the host resumes.',
    },
    screener: {
      ask: 'What did you handle as the host of your last live video job interview?',
      pass: 'They describe a break in the conversation and how they decided what the candidate should repeat, if anything.',
      redirect: 'Recruit a hiring team member who helped a candidate resume an interrupted answer.',
    },
  },
  'US-0054': {
    task: 'Track down an echo as the candidate starts a live video job interview.',
    signal: 'The candidate reports hearing each word twice after a second laptop joins from our conference room.',
    alternative: 'Keep one room audio connection and disconnect the second laptop from audio only.',
    disconfirm: 'The echo may continue if a third device in the room is still playing the call.',
    answer: 'I would turn off audio on the second laptop and ask what the candidate hears now. If the echo remains, I would check for another device in our room before asking them to change anything.',
    probe: 'What did you check when the candidate described the sound on the video call?',
    preview: {
      moment: 'I disconnected one laptop from audio during a video interview yesterday. The candidate said the echo was gone.',
      check: 'Ask the recruiter to sketch the devices in the room and mark which ones played sound.',
    },
    probeCase: {
      question: 'What did you try first on the second laptop?',
      reply: 'I muted its mic, but the candidate still heard an echo. Its speaker was playing the call right beside our room mic.',
      verify: 'Use a mock audio menu and ask the host which controls affect the microphone and which affect playback.',
    },
    screener: {
      ask: 'What happened when the applicant first spoke in the last video job interview you hosted?',
      pass: 'They recall what the applicant heard and which audio controls they checked on the hiring side.',
      redirect: 'Recruit a host who checked the room audio with a job candidate on the call.',
    },
  },
}
