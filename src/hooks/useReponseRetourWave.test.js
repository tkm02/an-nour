import { render, waitFor } from "@testing-library/react";
import { useReponseRetourWave } from "./useReponseRetourWave";
import { CANAL_PAIEMENT, signalerPaiementConfirme } from "../services/paiementWave";
import { installerCanalFactice } from "../testUtils/canalFactice";

const Formulaire = ({ reference, auSignal }) => {
  useReponseRetourWave(reference, auSignal);
  return null;
};

let canal;
beforeEach(() => {
  canal = installerCanalFactice();
});
afterEach(() => canal.restaurer());

describe("échange entre la page de retour Wave et l'onglet du formulaire (2026-12-17)", () => {
  test("même référence : l'onglet du formulaire relit le statut et répond « present »", async () => {
    const auSignal = jest.fn();
    const present = jest.fn();
    render(<Formulaire reference="AN26-TEST-001" auSignal={auSignal} />);
    signalerPaiementConfirme("AN26-TEST-001", present);
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    expect(auSignal).toHaveBeenCalledTimes(1);
  });

  test("autre référence : aucune réponse, aucune relecture", async () => {
    const auSignal = jest.fn();
    const present = jest.fn();
    render(<Formulaire reference="AN26-TEST-001" auSignal={auSignal} />);
    signalerPaiementConfirme("AN26-TEST-999", present);
    await new Promise((r) => setTimeout(r, 20));
    expect(present).not.toHaveBeenCalled();
    expect(auSignal).not.toHaveBeenCalled();
  });

  test("messages étrangers ignorés ; canal refermé quand l'onglet du formulaire disparaît", async () => {
    const auSignal = jest.fn();
    const { unmount } = render(<Formulaire reference="AN26-TEST-001" auSignal={auSignal} />);
    const autre = new BroadcastChannel(CANAL_PAIEMENT);
    autre.postMessage("verifier");
    autre.postMessage({ type: "verifier" });
    await new Promise((r) => setTimeout(r, 20));
    expect(auSignal).not.toHaveBeenCalled();
    unmount();
    expect(canal.ouverts.size).toBe(1);
  });

  test("sans référence ou sans BroadcastChannel : rien n'est ouvert, aucune erreur", () => {
    render(<Formulaire reference={null} />);
    expect(canal.ouverts.size).toBe(0);
    canal.restaurer();
    render(<Formulaire reference="AN26-TEST-001" />);
    expect(signalerPaiementConfirme("AN26-TEST-001", jest.fn())).toEqual(expect.any(Function));
  });
});
