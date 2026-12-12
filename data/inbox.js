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
  }
];
