import { useCallback, useEffect, useState } from "react";
import { Box, Container, Flex, Heading, Theme } from "@radix-ui/themes";
import ConnexionPage from "./pages/ConnexionPage.jsx";
import ComptoirPage from "./pages/ComptoirPage.jsx";
import OrdonnancePage from "./pages/OrdonnancePage.jsx";
import MedecinPage from "./pages/MedecinPage.jsx";

function readPath() {
  const path = location.pathname.replace(/\/+$/, "") || "/";
  return path === "/" ? "/comptoir" : path;
}

export default function App() {
  const [path, setPath] = useState(readPath);
  const [code, setCode] = useState("");
  const [ordonnance, setOrdonnance] = useState(null);
  const [loginTitle, setLoginTitle] = useState("");

  const navigate = useCallback((next, replace = false) => {
    const clean = next.replace(/\/+$/, "") || "/comptoir";
    if (replace) history.replaceState({}, "", clean);
    else history.pushState({}, "", clean);
    setPath(clean);
  }, []);

  useEffect(() => {
    if (location.pathname === "/" || location.pathname === "") {
      history.replaceState({}, "", "/comptoir");
    }
    const onPop = () => setPath(readPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const known = ["/comptoir", "/comptoir/ordonnance", "/medecin/ordonnances", "/connexion"];
    if (!known.includes(path)) navigate("/comptoir", true);
    if (path === "/comptoir/ordonnance" && !ordonnance) navigate("/comptoir", true);
  }, [path, ordonnance, navigate]);

  function refuse(title) {
    setLoginTitle(title);
    navigate("/connexion", true);
  }

  let page = null;
  if (path === "/connexion") {
    page = <ConnexionPage title={loginTitle} onBack={() => { setLoginTitle(""); navigate("/comptoir"); }} />;
  } else if (path === "/comptoir/ordonnance" && ordonnance) {
    page = (
      <OrdonnancePage
        ordonnance={ordonnance}
        code={code}
        onUnauthorized={refuse}
        onBack={() => { setOrdonnance(null); setCode(""); navigate("/comptoir"); }}
      />
    );
  } else if (path === "/medecin/ordonnances") {
    page = <MedecinPage onUnauthorized={refuse} />;
  } else if (path === "/comptoir") {
    page = (
      <ComptoirPage
        code={code}
        setCode={setCode}
        onUnauthorized={refuse}
        onFound={(found) => { setOrdonnance(found); navigate("/comptoir/ordonnance"); }}
      />
    );
  }

  return (
    <Theme accentColor="teal" grayColor="slate" radius="large" appearance="light">
      <Box className="topbar">
        <Flex justify="between" align="center" gap="4" wrap="wrap" px="4" py="3" style={{ maxWidth: 960, marginInline: "auto" }}>
          <Heading size="4" asChild>
            <a href="/comptoir">PharmaRelais · MediSlot</a>
          </Heading>
          <Flex gap="4" asChild>
            <nav aria-label="Navigation principale">
              <a href="/comptoir">Comptoir</a>
              <a href="/medecin/ordonnances">Suivi médecin</a>
            </nav>
          </Flex>
        </Flex>
      </Box>
      <Container size="3" py="6" px="4">
        {page}
      </Container>
    </Theme>
  );
}
