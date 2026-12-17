import { useTranslation } from 'react-i18next';
import { Box, Switch, Typography } from '@mui/material';

/**
 * "Open for opportunities" switch. When on, employers can find this student in "Matching candidates"
 * and invite them to apply; the BE only returns students with open_for_opportunities = true.
 */
export default function OpportunityToggle({ checked, onChange, sx }) {
    const { t } = useTranslation();
    const labelId = 'open-for-opportunities-label';

    return (
        <Box
            sx={{
                bgcolor: 'background.paper',
                p: { xs: 2.5, sm: 3 },
                borderRadius: 2,
                border: 1,
                borderColor: checked ? 'primary.light' : 'divider',
                ...sx,
            }}
        >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                <Typography id={labelId} variant="body1" sx={{ fontWeight: 500 }}>
                    {t('profile.open_for_opportunities')}
                </Typography>
                <Switch
                    checked={checked}
                    onChange={(e) => onChange(e.target.checked)}
                    slotProps={{ input: { 'aria-labelledby': labelId } }}
                />
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {checked ? t('profile.open_for_opportunities_on') : t('profile.open_for_opportunities_off')}
            </Typography>
        </Box>
    );
}
