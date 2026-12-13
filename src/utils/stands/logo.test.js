// Préparation du logo de stand — compression simulée (le canvas n'existe pas dans jsdom)
import { compresserLogo, ERREUR_LOGO } from "./logo";
import { compresserPhoto, ErreurPhoto } from "../recensementCo/photo";

jest.mock("../recensementCo/photo", () => {
  const reel = jest.requireActual("../recensementCo/photo");
  return { ...reel, compresserPhoto: jest.fn() };
});

const fichier = (type = "image/png", taille = 1000) => {
  const f = new File(["x"], "mon-logo.png", { type });
  Object.defineProperty(f, "size", { value: taille });
  return f;
};

beforeEach(() => jest.clearAllMocks());

test("logo compressé renvoyé sous le nom logo.jpg", async () => {
  compresserPhoto.mockResolvedValue(new File(["jpeg"], "photo.jpg", { type: "image/jpeg" }));
  const resultat = await compresserLogo(fichier());
  expect(resultat.name).toBe("logo.jpg");
  expect(resultat.type).toBe("image/jpeg");
});

test("format refusé avant toute compression", async () => {
  await expect(compresserLogo(fichier("image/gif"))).rejects.toThrow(/Format non accepté/);
  await expect(compresserLogo(null)).rejects.toBeInstanceOf(ErreurPhoto);
  expect(compresserPhoto).not.toHaveBeenCalled();
});

test("échec de compression : message propre au logo", async () => {
  compresserPhoto.mockRejectedValue(new ErreurPhoto("Impossible de lire cette image. Choisissez une autre photo."));
  await expect(compresserLogo(fichier())).rejects.toThrow(ERREUR_LOGO);
  compresserPhoto.mockRejectedValue(new ErreurPhoto("La photo reste trop lourde après compression (5 Mo maximum)."));
  await expect(compresserLogo(fichier())).rejects.toThrow(/Le logo reste trop lourd/);
});
