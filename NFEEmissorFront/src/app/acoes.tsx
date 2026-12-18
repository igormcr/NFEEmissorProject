import { Stack } from 'expo-router';
import { Text, View } from 'react-native';
import { PageHero } from '@/components/ui/page-hero';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { Palette } from '@/constants/theme';

export default function AcoesScreen() {
    return (
        <Screen>
            <Stack.Screen options={{ title: 'Ações NFS-e' }} />

            <PageHero
                eyebrow="Operações fiscais"
                title="Ações NFS-e"
                subtitle="O cancelamento ficará disponível quando a integração oficial de eventos assinados estiver implementada."
                icon="🛠️"
                colors={['#F43F5E', '#FB7185', '#F97316']}
            />

            <Card>
                <SectionHeader
                    icon="🚫"
                    title="Cancelar NFS-e"
                    subtitle="Indisponível nesta versão"
                    color={Palette.rose}
                    softColor={Palette.roseSoft}
                />
                <View style={{ padding: 14, borderRadius: 16, backgroundColor: Palette.roseSoft }}>
                    <Text style={{ color: Palette.ink, fontSize: 14, fontWeight: '700' }}>
                        Nenhuma solicitação será enviada.
                    </Text>
                    <Text style={{ color: Palette.inkSoft, fontSize: 13, lineHeight: 19, marginTop: 6 }}>
                        O cancelamento exige o XML oficial do evento assinado. Até essa implementação, use Consultar NFS-e para verificar a situação da nota.
                    </Text>
                </View>
            </Card>
        </Screen>
    );
}
