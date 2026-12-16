import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { PageErreur, PageIntrouvable } from "./PageIntrouvable";

const afficher = (routes, chemin) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [chemin] })} />);

test("adresse inconnue : page en français avec un lien vers l'accueil", () => {
  afficher([{ path: "*", element: <PageIntrouvable /> }], "/nexiste-pas");
  expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /retour à l.accueil/i })).toHaveAttribute("href", "/");
});

test("erreur d'affichage : message simple, sans détail technique", () => {
  const journal = jest.spyOn(console, "error").mockImplementation(() => {});
  const Casse = () => {
    throw new Error("detail-interne");
  };
  afficher([{ path: "/", element: <Casse />, errorElement: <PageErreur /> }], "/");
  expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  expect(screen.queryByText(/detail-interne/)).not.toBeInTheDocument();
  journal.mockRestore();
});
