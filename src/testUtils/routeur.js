// Montage d'une page dans un routeur « de données » en mémoire (comme createBrowserRouter en production) : requis par
// useBlocker (hooks/useAvertissementSortie.js). Toute autre adresse affiche « Autre page ».
import React from "react";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

export const rendreAvecRouteur = (element, url = "/") => {
  const chemin = url.split("?")[0];
  const routeur = createMemoryRouter(
    [{ path: chemin, element }, { path: "*", element: <p>Autre page</p> }],
    { initialEntries: [url] }
  );
  return { ...render(<RouterProvider router={routeur} />), routeur };
};
