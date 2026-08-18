import { useContext } from 'react'
import SettingsContext from '../context/SettingsContext'

function useSettings() {
    const context = useContext(SettingsContext)

    if (!context) {
        throw new Error(
            'useSettings는 SettingsProvider 내부에서 사용해야 합니다.',
        )
    }

    return context
}

export default useSettings