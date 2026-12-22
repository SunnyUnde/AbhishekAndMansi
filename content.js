// The only file that needs editing to update the site.
// Every string carries both languages: mr (Marathi) and en (English).
// A test asserts no value is left as a "TODO: " placeholder.

export const CONTENT = Object.freeze({
  // The Vivah start instant, which the countdown counts to. The +05:30 offset
  // is IST, so the countdown is correct for a guest opening the site from any
  // timezone.
  eventISO: "2026-12-31T12:35:00+05:30",

  // When the page stops saying the ceremony is under way and thanks the guests.
  marriedISO: "2026-12-31T15:00:00+05:30",

  // The Haldi start instant. Only the structured data reads it, as the
  // wedding's sub event; the page itself states the Haldi in words.
  haldiISO: "2026-12-30T16:00:00+05:30",

  // The owner's own share link for Sanjog Lawns. It opens the pin they chose.
  // The long form (coordinates plus place id) could not be resolved from the
  // build machine, so the structured data carries no coordinates.
  mapUrl: "https://maps.app.goo.gl/WgUdKNPsvAWkXb7J8",

  // The deployed origin, no trailing slash. Open Graph, the canonical link and
  // schema.org all require absolute URLs, so this is the one address on the
  // page that cannot be written as a relative path. A test pins every absolute
  // URL in index.html to this value, so changing the domain is a one line edit.
  siteUrl: "https://abhishek-and-mansi.netlify.app",

  strings: {
    "meta.title": { mr: "अभिषेक आणि मानसी | शुभ विवाह", en: "Abhishek and Mansi | Wedding" },
    "meta.description": {
      mr: "अभिषेक आणि मानसी यांचा शुभ विवाह सोहळा, 31 डिसेंबर 2026, संजोग लॉन्स, अहिल्यानगर.",
      en: "The wedding of Abhishek and Mansi, 31 December 2026, Sanjog Lawns, Ahilyanagar."
    },

    "nav.toggle": { mr: "English", en: "मराठी" },
    "nav.toggleLabel": { mr: "भाषा बदला", en: "Change language" },

    // The cover. "॥ श्री ॥" and "Weds" are written the same in both languages, as
    // on the printed invitation. The groom's name comes first.
    "hero.blessing": { mr: "॥ श्री ॥", en: "॥ श्री ॥" },
    "hero.groom": { mr: "अभिषेक", en: "Abhishek" },
    "hero.weds": { mr: "Weds", en: "Weds" },
    "hero.bride": { mr: "मानसी", en: "Mansi" },
    "hero.haldi": { mr: "हळद: बुधवार, 30 डिसेंबर 2026", en: "Haldi: Wednesday, 30 December 2026" },
    "hero.vivah": {
      mr: "विवाह: गुरुवार, 31 डिसेंबर 2026, दुपारी 12:35",
      en: "Wedding: Thursday, 31 December 2026, 12:35 PM"
    },

    // The invocation. The English is transliterated, never translated: a
    // mantra and a shloka are recited, not read for meaning, and the dandas are
    // carried across as the ASCII pipes a reciter expects. The single danda
    // ends the first line and the double danda closes the verse, so neither is
    // punctuation to tidy up. Two keys for the shloka, not one string with a
    // newline in it, because these are set with textContent and a literal
    // newline would collapse to a space.
    "invocation.om": { mr: "ॐ श्री गणेशाय नमः", en: "Om Shri Ganeshaya Namah" },
    "invocation.shlokaOne": {
      mr: "वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ ।",
      en: "Vakratunda Mahakaya Suryakoti Samaprabha |"
    },
    "invocation.shlokaTwo": {
      mr: "निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा ॥",
      en: "Nirvighnam Kuru Me Deva Sarvakaryeshu Sarvada ||"
    },
    "invocation.blessing": {
      mr: "श्री कानिफनाथ महाराजांचा शुभ आशीर्वाद सह.",
      en: "With the blessings of Shri Kanifnath Maharaj."
    },

    "welcome.family": {
      mr: "समस्त उंडे कुटुंबाकडून तुम्हाला आग्रहाचे आमंत्रण",
      en: "The whole Unde family warmly invites you"
    },
    "welcome.announce": {
      mr: "श्री गणेशाच्या कृपेने अभिषेक आणि मानसी यांचा शुभ विवाह सोहळा 31 डिसेंबर 2026 रोजी संपन्न होणार आहे.",
      en: "By the grace of Shri Ganesh, Abhishek and Mansi will be married on 31 December 2026."
    },

    "events.heading": { mr: "कार्यक्रम", en: "Ceremonies" },
    "events.haldiName": { mr: "हळद", en: "Haldi" },
    "events.haldiDate": { mr: "बुधवार, 30 डिसेंबर 2026", en: "Wednesday, 30 December 2026" },
    "events.haldiTime": { mr: "सायं. 4 ते 6", en: "4 PM to 6 PM" },
    "events.vivahName": { mr: "विवाह", en: "Wedding" },
    "events.vivahDate": { mr: "गुरुवार, 31 डिसेंबर 2026", en: "Thursday, 31 December 2026" },
    "events.vivahTime": { mr: "दुपारी 12:35", en: "12:35 PM" },
    "events.place": { mr: "संजोग लॉन (अहिल्यानगर)", en: "Sanjog Lawns (Ahilyanagar)" },

    "venue.name": { mr: "संजोग लॉन्स अँड बँक्वेट", en: "Sanjog Lawns and Banquet" },
    "venue.address": {
      mr: "राजपाल जवळ, डॉन बॉस्को परिसर, अहिल्यानगर, महाराष्ट्र 414003",
      en: "Near Rajpal, Don Bosco Area, Ahilyanagar, Maharashtra 414003"
    },
    "venue.mapCta": { mr: "लोकेशन साठी क्लिक करा", en: "Click for location" },

    "note.body": {
      mr: "आम्हा दोघांनाही खूप आनंद होत आहे की तुम्ही आमच्या आयुष्यातील या सर्वात खास आणि आनंदी दिवसाचे साक्षीदार होत आहात. साखरपुड्यापासून तुमच्या सगळ्यांकडून मिळालेलं प्रेम, आशीर्वाद आणि आपुलकी पाहून आम्ही खरोखरच भारावून गेलो आहोत. या गोड भावनांनी आमच्या मनात एक वेगळीच जागा घेतली आहे. तुमच्या या प्रेमाबद्दल आणि आपुलकीबद्दल आम्हा दोघांकडून मनापासून खूप खूप धन्यवाद! आता आमच्या लग्नाच्या सोहळ्यातही तुमची साथ आणि आशीर्वाद मिळावेत, याची आम्ही आतुरतेने वाट पाहत आहोत.",
      en: "We are both so happy that you will be with us to witness the most special and joyful day of our lives. Since the engagement, the love, blessings and warmth you have all shown us have truly overwhelmed us, and these feelings have found a place of their own in our hearts. From both of us, thank you, with all our hearts, for your love and affection! Now we look forward eagerly to having you with us, and to your blessings, at our wedding too."
    },
    "note.sign": { mr: "तुमचेच, वर आणि वधू", en: "Yours, the groom and bride" },

    "countdown.heading": { mr: "किती वेळ राहिला", en: "The Countdown Begins" },
    "countdown.days": { mr: "दिवस", en: "Days" },
    "countdown.hours": { mr: "तास", en: "Hours" },
    "countdown.minutes": { mr: "मिनिटे", en: "Minutes" },
    "countdown.seconds": { mr: "सेकंद", en: "Seconds" },
    "countdown.begun": {
      mr: "शुभ मंगल सावधान! विवाह सोहळा सुरू झाला आहे.",
      en: "The wedding ceremony has begun."
    },
    "countdown.passed": {
      mr: "आमचा विवाह संपन्न झाला. आपल्या आशीर्वादाबद्दल मनःपूर्वक आभार.",
      en: "We are married. Thank you for all your blessings."
    },

    "footer.note": { mr: "आपल्या शुभेच्छा हाच आमचा आशीर्वाद.", en: "Your blessings are the only gift we need." }
  }
});
