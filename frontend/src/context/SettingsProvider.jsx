import { useEffect, useState } from 'react'
import SettingsContext from './SettingsContext'

const STORAGE_KEY = 'finpilot-settings'

const DEFAULT_SETTINGS = {
    name: '은지',
    email: '',
    profileImage: '',
    targetSavingsRate: 30,
    budgetWarningEnabled: true,
    budgetOverEnabled: true,
    monthlyReportEnabled: true,
}

function getSavedSettings() {
    try {
        const savedSettings =
            localStorage.getItem(STORAGE_KEY)

        if (!savedSettings) {
            return DEFAULT_SETTINGS
        }

        const parsedSettings =
            JSON.parse(savedSettings)

        return {
            ...DEFAULT_SETTINGS,
            ...parsedSettings,
        }
    } catch (error) {
        console.error(
            '설정 데이터를 불러오지 못했습니다.',
            error,
        )

        return DEFAULT_SETTINGS
    }
}

function SettingsProvider({ children }) {
    const [settings, setSettings] = useState(
        getSavedSettings,
    )

    useEffect(() => {
        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(settings),
            )
        } catch (error) {
            console.error(
                '설정 데이터를 저장하지 못했습니다.',
                error,
            )
        }
    }, [settings])

    const saveSettings = (newSettings) => {
        setSettings((previousSettings) => ({
            ...previousSettings,
            ...newSettings,
        }))
    }

    const resetSettings = () => {
        setSettings({
            ...DEFAULT_SETTINGS,
        })
    }

    const contextValue = {
        settings,
        saveSettings,
        resetSettings,
    }

    return (
        <SettingsContext.Provider
            value={contextValue}
        >
            {children}
        </SettingsContext.Provider>
    )
}

export default SettingsProvider