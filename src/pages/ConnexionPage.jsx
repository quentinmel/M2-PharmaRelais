import { Button, Card, Flex, Heading, Text } from "@radix-ui/themes";
import Notice from "../Notice.jsx";

export default function ConnexionPage({ title, onBack }) {
  return (
    <Card size="3" style={{ maxWidth: 460, marginInline: "auto" }}>
      <Flex direction="column" gap="4">
        <Heading size="6">Connexion requise</Heading>
        {title ? <Notice problem={{ title }} /> : <Text color="gray">Connectez-vous pour accéder à cette page.</Text>}
        <Button onClick={onBack}>Retour au comptoir</Button>
      </Flex>
    </Card>
  );
}
