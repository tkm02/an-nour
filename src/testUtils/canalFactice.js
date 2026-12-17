// BroadcastChannel factice pour les tests (jsdom n'en fournit pas) : bus en mémoire, livraison asynchrone et sans
// écho à l'émetteur, comme dans le navigateur. Les canaux fermés ne reçoivent plus rien.
export const installerCanalFactice = () => {
  const ouverts = new Set();
  class CanalFactice {
    constructor(nom) {
      this.name = nom;
      this.onmessage = null;
      ouverts.add(this);
    }

    postMessage(data) {
      const destinataires = [...ouverts].filter((c) => c !== this && c.name === this.name);
      setTimeout(() => destinataires.forEach((c) => ouverts.has(c) && c.onmessage?.({ data })), 0);
    }

    close() {
      ouverts.delete(this);
    }
  }
  const precedent = global.BroadcastChannel;
  global.BroadcastChannel = CanalFactice;
  return {
    ouverts,
    restaurer: () => {
      if (precedent) global.BroadcastChannel = precedent;
      else delete global.BroadcastChannel;
    },
  };
};
