type Message = { to: string; subject: string; text: string };

// Each caller owns a transient inbox. Nothing leaves the process or goes to logs.
export function createMailSink(unavailable = false) {
  const inbox: Message[] = [];
  return {
    send(message: Message) {
      if (unavailable) throw new Error("Local mail provider unavailable");
      inbox.push({ ...message });
      if (inbox.length > 200) inbox.shift();
    },
    read(): Message[] {
      return inbox.map((message) => ({ ...message }));
    },
    drain(): Message[] {
      return inbox.splice(0);
    },
  };
}
