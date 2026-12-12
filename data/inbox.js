// The student's inbox. Loaded always (it is small and the header badge needs the unread count).
// An email is data: who sent it, what it says, and one button that leads somewhere real.
window.INBOX = [
  {
    id: "k8",
    from: "K8 Games",
    address: "studio@k8games.example",
    subject: "We built your game — want to try it?",
    date: "12 Dec",
    unread: true,
    preview: "We read the design you wrote for lesson 8. Our team spent a week making it playable…",
    body: [
      "Hello,",
      "We are a small studio that looks for game ideas written by players rather than by marketers. A teacher sent us a design document from a lesson about how a city gets built, and one page of it was a complete game: GGG — grand, grand, grand.",
      "We built it. The rules are the ones in your homework: click a lot to earn coins, spend 100 coins for double coins per click, 1,000 coins for a worker, and the last upgrade for a group of Indians from Lebanon. Hold five clicks a second for a minute and the coins double, and the background goes jumpy and colourful. If you find the program's code and type it in, you get the achievement 'Cheater'. Five minutes at five clicks a second earns 'Disciplined'.",
      "We added one thing you did not ask for. The build watches the rhythm of your clicks: when every click arrives at exactly the same interval, a machine is doing it, and the game switches to counting clicks per second instead of clicks. Try to beat that, and you get 'Cheating! again???!!!'",
      "One question, because we argue about it in the studio: is the joke on the player, or on the game? Your answer decides what we build next.",
      "— K8 Games"
    ],
    action: { label: "Try now ▶", href: "#/game" }
  },
  {
    id: "bmw",
    from: "BMW Customer Experience",
    address: "no-reply@customer.bmw.example",
    subject: "Re: Your letter — heated seats, and the future of air",
    date: "13 Dec",
    unread: true,
    preview: "Thank you for your letter. We shared it with 14 departments. None of them agreed with you, which is how we knew it was a good letter…",
    body: [
      "Dear Customer,",
      "Thank you for your letter about the heated seats. We read it carefully, twice, and then we read it again in a meeting where twelve people were paid to disagree with it. Nobody could. So we have decided to answer your last question honestly: what pushed us to make it a subscription?",
      "Ideas. Ideas are expensive. The heating element was already in your car, it is true — but the idea of charging you for it every month cost us three years of research, two focus groups and one very long lunch in Munich. You paid 30,000 to 200,000 for the car, which we agree is a serious amount of money. It is also, from our side of the table, the beginning of the conversation rather than the end of it.",
      "You wrote that a switch locked by software is 'kind of stupid'. We prefer the phrase 'a switch with a future'. A switch you buy once is a switch that earns our shareholders nothing after the first day. A switch you rent is a relationship. We are, above all, a company that believes in relationships.",
      "That brings us to the reason for this email. You are right that the heated seats were a mistake. The heating elements are, after all, physically inside the car, and some customers kept pointing at them. So we are moving to something the car does not contain: air.",
      "The Air Package costs 12.90 a month. It unlocks fresh air in the cabin, delivered by the ventilation system you already own, at a temperature you choose, with a choice of three fragrances: Alpine Morning, New Leather and Rain on Asphalt. The first 30 days are free — we want you to smell what you have been missing. After that, the air outside the window remains available at no cost, but only in its natural form: diesel, a little exhaust, and that one truck from 2009 that always seems to be in front of you.",
      "We know what you are thinking: air was free before. Yes. And so was silence, until somebody sold you noise cancellation. Progress is simply the process of finding the things you did not notice and putting a price on them. The Air Package is not a switch — it is a service, because our engineers must certify every molecule before it enters the cabin, and certification is not free.",
      "Your letter changes nothing, and we mean that as a compliment: it is the reason we wrote back. The heated seats are gone. The air is just beginning.",
      "Yours faithfully,",
      "The BMW Customer Experience Team",
      "P.S. If you do not wish to receive emails about air, you may unsubscribe from emails about air. Emails about seats will continue."
    ],
    action: { label: "Open lesson 9 ▶", href: "#/student/9" }
  }
];
