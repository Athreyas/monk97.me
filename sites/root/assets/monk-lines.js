/* What the monk says when he's clicked. Edit freely: this file holds words only, monk.js does the rest.
 *
 * Lowercase, dry, kind, and short: about 90 characters, so a bubble stays small on a phone.
 * A question is [what he asks, [[an answer, what he says to it], ...]].
 */
window.MONK_LINES = {
  /* the first thing, a few seconds after a page opens, once a visit. Then a short call now and then, until he's been clicked */
  hey: { first: 'hey. click me, i talk.', again: 'hey. you again.', sleep: 'zzz… click… zzz', run: 'hey! can\'t stop!', traffic: 'beep beep. click me.', trip: 'beep beep. click me.', bike: 'ding ding. click me.', kayak: 'ahoy. click me.' },
  calls: ['psst.', 'over here.', 'still here.', 'i do know things.'],

  hello: ['hi. i live here. the big name is the landlord.', 'hi. you found the only clickable monk on this site.'],

  /* what he's doing when you click him. The names are the ones in sky.js and sky-days.js */
  doing: {
    sleep:    ['zzz… it was dns… zzz', 'zzz… do not… deploy… friday… zzz', 'five more minutes. nothing is down.'],
    meditate: ['breathing in. breathing out. ignoring the phone.', 'inbox zero is a state of mind.'],
    workout:  ['lifting weights. it is just load testing.', 'three sets of ten. then i scale down.'],
    run:      ['can\'t stop. i have an uptime to keep.', 'running. not from anything. probably.'],
    traffic:  ['i have read this bumper sticker four times.', 'this freeway is a queue with no workers.', 'merging. unlike git, nobody here reads the diff.'],
    desk:     ['two screens, one of them useful.', 'the fix was one character. finding it was the job.'],
    walk:     ['walking to lunch. it is my shortest pipeline.'],
    eat:      ['i never talk about outages with my mouth full.'],
    nerd:     ['i rewrote it in rust. it is now correct, and late.', 'reading the man page. all of it. on purpose.'],
    cook:     ['dinner is the only deploy i do without a rollback.', 'the recipe says to taste. finally, a spec i can work with.'],
    tv:       ['one more episode. that was the estimate, not the limit.'],
    book:     ['one more page. i said that forty pages ago.'],
    phone:    ['i was only checking the time. that was an hour ago.'],
    lazy:     ['idle at zero percent. as designed.'],
    photo:    ['shh. the light is doing something.', 'i took forty photos. one of them is the photo.'],
    bike:     ['uphill both ways. i checked the map.'],
    hike:     ['the summit is an eventually consistent idea.'],
    kayak:    ['no signal out here. best monitoring i ever had.'],
    trip:     ['are we there yet? no. i am also the driver.'],
    camp:     ['the fire is the only thing i want up tonight.'],
    kite:     ['it is a balloon with opinions.'],
    sparkler: ['small fire. controlled. no ticket needed.'],
    holi:     ['this robe was one color this morning.'],
    ghost:    ['boo. i am a zombie process.'],
    grill:    ['medium. the heat and the plan.']
  },

  /* what it's like outside */
  sky: {
    wind:    ['the windmills are autoscaling.'],
    clear:   ['not a cloud. i mean that in both ways.'],
    clouds:  ['it\'s all in the cloud today.'],
    fog:     ['visibility is poor. like most dashboards.'],
    drizzle: ['it is raining, in beta.'],
    rain:    ['the lake is filling up. someone should set an alert.'],
    storm:   ['that flash was not me deploying.'],
    snow:    ['snow. here. i\'ve filed a bug.'],
    night:   ['one of those stars is a minute late. i filed a ticket.'],
    day:     ['the birds know what time it is. i just ask them.']
  },

  /* his dog takes the letters (dog.js). The first is for writing, the rest for everywhere */
  dog: { writing: ['something in here you\'d like to talk about? tell my dog. he brings me the mail.'],
    any: ['want to reach me? talk to my dog. he carries letters.', 'my dog knows how to reach me. go on, he\'s friendly.', 'no form, no ticket. hand my dog a letter.'],
    pick: 'give him a letter' },

  any: ['it was fine when i went to sleep. it was fine when i woke up. i trust neither.',
    'the best monitoring is a neighbor with opinions.',
    'there are two kinds of disks: failed, and not yet.',
    'i asked the birds for milliseconds. they left.'],

  ask: [
    ['tabs or spaces? careful. i have all day.', [['tabs', 'tabs. brave. i respect it from a distance.'], ['spaces', 'spaces. we can share a desk.']]],
    ['something is broken. is it dns?', [['yes', 'it is always dns.'], ['no', 'give it an hour. it is dns.']]],
    ['quick one. how do you leave vim?', [[':q!', 'welcome back. it has been years out here.'], ['you don\'t', 'correct. i have been in since 2014.']]],
    ['a server and a houseplant: which one did you water last?', [['the plant', 'good. the server will let you know.'], ['the server', 'please sit down. do not touch anything.']]]
  ],

  /* {post} is the newest piece in writing. He looks it up himself */
  post: ['the ink is still wet: {post}', 'new in writing: {post}'],

  writing: ['part 4 is about sixteen days of backups that weren\'t. i still think about it.',
    'each page i finish flies off. i used to call that publishing.',
    'the commands are left in. so are the mistakes.'],

  /* on the projects page, in the order of the list: about the one that's picked */
  projects: ['1.6 gb down to 4 mb. i am trying the same with lunch.',
    'it buries 1,500 purchases for the winter. i only said "back them up".',
    'it reads claude\'s replies out loud. it skips the code. so do i.',
    'seventy watts. my reading lamp is jealous.',
    'it shows everything, and says where nothing is. took a while.',
    'notes about notes. i keep mine in there.',
    'it knows who paid for dinner. it is always the same person.',
    'ah. me. no comment.'],

  /* the résumé: one short line, then he's quiet */
  resume: ['the pdf button is the short version. i\'ll be over here.', 'keep reading. it gets to the good part.'],

  /* {n} is how many services answered in the last report */
  lab: ['{n} services answered. nobody raised their voice.', 'i climb this thing all day. there is no lift.', 'every lamp is a service. the quiet ones worry me.'],

  /* the uptime run */
  invite: ['quiet day. want to keep me up for a while?', 'the pagers are out. i jump, you press. deal?'],
  calm: 'this one moves a lot, and you asked for less of that. still want to?',
  again: ['again', 'enough'],
  rank: [[0, 'that was a health check.'], [10, 'one nine.'], [30, 'two nines.'], [60, 'three nines. people pay for this.'], [120, 'four nines. who is on call, you?'], [300, 'five nines. please go outside.']],
  best: 'longest yet.'
};
