import {
    useEffect,
    useRef,
    useState,
} from 'react'
import useSettings from '../hooks/useSettings'

function resizeProfileImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()

        reader.onload = () => {
            const image = new Image()

            image.onload = () => {
                const size = 320

                const canvas =
                    document.createElement('canvas')

                const context =
                    canvas.getContext('2d')

                canvas.width = size
                canvas.height = size

                const sourceSize = Math.min(
                    image.width,
                    image.height,
                )

                const sourceX =
                    (image.width - sourceSize) / 2

                const sourceY =
                    (image.height - sourceSize) / 2

                context.drawImage(
                    image,
                    sourceX,
                    sourceY,
                    sourceSize,
                    sourceSize,
                    0,
                    0,
                    size,
                    size,
                )

                const resizedImage =
                    canvas.toDataURL(
                        'image/jpeg',
                        0.82,
                    )

                resolve(resizedImage)
            }

            image.onerror = () => {
                reject(
                    new Error(
                        '이미지를 불러오지 못했습니다.',
                    ),
                )
            }

            image.src = reader.result
        }

        reader.onerror = () => {
            reject(
                new Error(
                    '파일을 읽지 못했습니다.',
                ),
            )
        }

        reader.readAsDataURL(file)
    })
}

function SettingsPage() {
    const {
        settings,
        saveSettings,
        resetSettings,
    } = useSettings()

    const [formData, setFormData] =
        useState(settings)

    const [toast, setToast] =
        useState(null)

    const [isProcessingImage, setIsProcessingImage] =
        useState(false)

    const toastTimerRef = useRef(null)

    useEffect(() => {
        setFormData(settings)
    }, [settings])

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) {
                window.clearTimeout(
                    toastTimerRef.current,
                )
            }
        }
    }, [])

    const showToast = (
        message,
        type = 'success',
    ) => {
        if (toastTimerRef.current) {
            window.clearTimeout(
                toastTimerRef.current,
            )
        }

        setToast({
            message,
            type,
        })

        toastTimerRef.current =
            window.setTimeout(() => {
                setToast(null)
            }, 2800)
    }

    const handleChange = (event) => {
        const {
            name,
            value,
            type,
            checked,
        } = event.target

        setFormData(
            (previousFormData) => ({
                ...previousFormData,
                [name]:
                    type === 'checkbox'
                        ? checked
                        : value,
            }),
        )
    }

    const handleProfileImageChange =
        async (event) => {
            const file =
                event.target.files?.[0]

            event.target.value = ''

            if (!file) {
                return
            }

            if (
                !file.type.startsWith(
                    'image/',
                )
            ) {
                showToast(
                    '이미지 파일만 등록할 수 있습니다.',
                    'error',
                )

                return
            }

            if (
                file.size >
                5 * 1024 * 1024
            ) {
                showToast(
                    '5MB 이하의 이미지를 선택해주세요.',
                    'error',
                )

                return
            }

            try {
                setIsProcessingImage(true)

                const resizedImage =
                    await resizeProfileImage(
                        file,
                    )

                setFormData(
                    (previousFormData) => ({
                        ...previousFormData,
                        profileImage:
                            resizedImage,
                    }),
                )

                showToast(
                    '프로필 사진을 선택했습니다. 설정 저장을 눌러주세요.',
                    'info',
                )
            } catch (error) {
                console.error(
                    '프로필 이미지 처리 실패',
                    error,
                )

                showToast(
                    '프로필 사진을 불러오지 못했습니다.',
                    'error',
                )
            } finally {
                setIsProcessingImage(false)
            }
        }

    const handleRemoveProfileImage = () => {
        setFormData(
            (previousFormData) => ({
                ...previousFormData,
                profileImage: '',
            }),
        )

        showToast(
            '프로필 사진을 삭제했습니다. 설정 저장을 눌러주세요.',
            'info',
        )
    }

    const handleSubmit = (event) => {
        event.preventDefault()

        const trimmedName =
            formData.name.trim()

        if (!trimmedName) {
            showToast(
                '이름을 입력해주세요.',
                'error',
            )

            return
        }

        const targetSavingsRate =
            Math.min(
                Math.max(
                    Number(
                        formData.targetSavingsRate,
                    ) || 0,
                    0,
                ),
                100,
            )

        const nextSettings = {
            ...formData,
            name: trimmedName,
            email:
                formData.email.trim(),
            targetSavingsRate,
        }

        saveSettings(nextSettings)

        setFormData(nextSettings)

        showToast(
            '설정이 저장되었습니다.',
            'success',
        )
    }

    const handleResetSettings = () => {
        const shouldReset =
            window.confirm(
                '설정을 기본값으로 되돌릴까요?',
            )

        if (!shouldReset) {
            return
        }

        resetSettings()

        showToast(
            '기본 설정으로 되돌렸습니다.',
            'success',
        )
    }

    const handleResetFinanceData = () => {
        const shouldReset =
            window.confirm(
                '모든 거래 내역과 예산 데이터를 삭제할까요?\n삭제한 데이터는 복구할 수 없습니다.',
            )

        if (!shouldReset) {
            return
        }

        localStorage.removeItem(
            'finpilot-transactions',
        )

        localStorage.removeItem(
            'finpilot-budgets',
        )

        window.alert(
            '금융 데이터가 초기화되었습니다.',
        )

        window.location.reload()
    }

    const profileInitial =
        formData.name?.trim()?.charAt(0) ||
        'F'

    return (
        <>
            {toast && (
                <div
                    className={`settings-toast settings-toast-${toast.type}`}
                    role="status"
                >
                    <div className="settings-toast-icon">
                        {toast.type ===
                        'success'
                            ? '✓'
                            : toast.type ===
                                'error'
                              ? '!'
                              : 'i'}
                    </div>

                    <div>
                        <strong>
                            {toast.type ===
                            'success'
                                ? '완료'
                                : toast.type ===
                                    'error'
                                  ? '확인해주세요'
                                  : '안내'}
                        </strong>

                        <p>
                            {toast.message}
                        </p>
                    </div>
                </div>
            )}

            <main className="settings-page">
                <section className="settings-page-header">
                    <div>
                        <span className="dashboard-badge">
                            SETTINGS
                        </span>

                        <h1>설정</h1>

                        <p>
                            프로필과 금융 관리 기준,
                            알림 환경을 설정할 수
                            있습니다.
                        </p>
                    </div>
                </section>

                <form
                    className="settings-content"
                    onSubmit={handleSubmit}
                >
                    {/* =========================
                        Profile
                    ========================= */}

                    <section className="settings-card">
                        <div className="settings-card-header">
                            <div className="settings-card-icon">
                                👤
                            </div>

                            <div>
                                <span className="dashboard-card-label">
                                    PROFILE
                                </span>

                                <h2>
                                    프로필 설정
                                </h2>

                                <p>
                                    FinPilot에서
                                    사용할 기본 사용자
                                    정보를 관리합니다.
                                </p>
                            </div>
                        </div>

                        <div className="settings-profile-upload-area">
                            <div className="settings-profile-preview">
                                {formData.profileImage ? (
                                    <img
                                        src={
                                            formData.profileImage
                                        }
                                        alt="프로필 미리보기"
                                    />
                                ) : (
                                    <span>
                                        {
                                            profileInitial
                                        }
                                    </span>
                                )}
                            </div>

                            <div className="settings-profile-upload-info">
                                <strong>
                                    프로필 사진
                                </strong>

                                <p>
                                    JPG, PNG 등 이미지
                                    파일을 등록할 수
                                    있습니다. 최대
                                    5MB까지 지원합니다.
                                </p>

                                <div className="settings-profile-upload-actions">
                                    <label className="settings-profile-upload-button">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={
                                                handleProfileImageChange
                                            }
                                            disabled={
                                                isProcessingImage
                                            }
                                        />

                                        {isProcessingImage
                                            ? '사진 처리 중...'
                                            : formData.profileImage
                                              ? '사진 변경'
                                              : '사진 선택'}
                                    </label>

                                    {formData.profileImage && (
                                        <button
                                            type="button"
                                            className="settings-profile-remove-button"
                                            onClick={
                                                handleRemoveProfileImage
                                            }
                                        >
                                            사진 삭제
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="settings-form-grid">
                            <label className="settings-field">
                                <span>이름</span>

                                <input
                                    type="text"
                                    name="name"
                                    value={
                                        formData.name
                                    }
                                    onChange={
                                        handleChange
                                    }
                                    placeholder="이름을 입력해주세요"
                                    maxLength={20}
                                />
                            </label>

                            <label className="settings-field">
                                <span>
                                    이메일
                                    <small>
                                        선택
                                    </small>
                                </span>

                                <input
                                    type="email"
                                    name="email"
                                    value={
                                        formData.email
                                    }
                                    onChange={
                                        handleChange
                                    }
                                    placeholder="example@email.com"
                                />
                            </label>
                        </div>

                        <div className="settings-info-box">
                            <span>i</span>

                            <p>
                                현재는 브라우저에
                                저장되며, 로그인
                                기능을 구현한 뒤
                                계정 정보와 연결할
                                예정입니다.
                            </p>
                        </div>
                    </section>

                    {/* =========================
                        Financial Goal
                    ========================= */}

                    <section className="settings-card">
                        <div className="settings-card-header">
                            <div className="settings-card-icon">
                                ◎
                            </div>

                            <div>
                                <span className="dashboard-card-label">
                                    FINANCIAL GOAL
                                </span>

                                <h2>
                                    금융 관리 목표
                                </h2>

                                <p>
                                    AI 금융 코치가
                                    참고할 개인 금융
                                    목표를 설정합니다.
                                </p>
                            </div>
                        </div>

                        <div className="settings-goal-area">
                            <label className="settings-field settings-goal-field">
                                <span>
                                    목표 저축률
                                </span>

                                <div className="settings-percentage-input">
                                    <input
                                        type="number"
                                        name="targetSavingsRate"
                                        min="0"
                                        max="100"
                                        value={
                                            formData.targetSavingsRate
                                        }
                                        onChange={
                                            handleChange
                                        }
                                    />

                                    <strong>
                                        %
                                    </strong>
                                </div>
                            </label>

                            <div className="settings-goal-preview">
                                <div>
                                    <span>
                                        나의 목표
                                    </span>

                                    <strong>
                                        {
                                            formData.targetSavingsRate
                                        }
                                        %
                                    </strong>
                                </div>

                                <p>
                                    매월 수입의{' '}
                                    {
                                        formData.targetSavingsRate
                                    }
                                    % 이상을 남기는
                                    것을 목표로 합니다.
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* =========================
                        Notifications
                    ========================= */}

                    <section className="settings-card">
                        <div className="settings-card-header">
                            <div className="settings-card-icon">
                                🔔
                            </div>

                            <div>
                                <span className="dashboard-card-label">
                                    NOTIFICATION
                                </span>

                                <h2>
                                    알림 설정
                                </h2>

                                <p>
                                    중요한 소비 상태를
                                    놓치지 않도록 알림
                                    기준을 설정합니다.
                                </p>
                            </div>
                        </div>

                        <div className="settings-toggle-list">
                            <label className="settings-toggle-item">
                                <div>
                                    <strong>
                                        예산 주의
                                        알림
                                    </strong>

                                    <p>
                                        카테고리 예산
                                        사용률이 80%
                                        이상일 때
                                        알려줍니다.
                                    </p>
                                </div>

                                <input
                                    type="checkbox"
                                    name="budgetWarningEnabled"
                                    checked={
                                        formData.budgetWarningEnabled
                                    }
                                    onChange={
                                        handleChange
                                    }
                                />

                                <span className="settings-switch" />
                            </label>

                            <label className="settings-toggle-item">
                                <div>
                                    <strong>
                                        예산 초과
                                        알림
                                    </strong>

                                    <p>
                                        설정한 예산을
                                        초과했을 때
                                        알려줍니다.
                                    </p>
                                </div>

                                <input
                                    type="checkbox"
                                    name="budgetOverEnabled"
                                    checked={
                                        formData.budgetOverEnabled
                                    }
                                    onChange={
                                        handleChange
                                    }
                                />

                                <span className="settings-switch" />
                            </label>

                            <label className="settings-toggle-item">
                                <div>
                                    <strong>
                                        월간 금융
                                        리포트
                                    </strong>

                                    <p>
                                        월별 소비와
                                        저축 결과를
                                        요약해서
                                        확인합니다.
                                    </p>
                                </div>

                                <input
                                    type="checkbox"
                                    name="monthlyReportEnabled"
                                    checked={
                                        formData.monthlyReportEnabled
                                    }
                                    onChange={
                                        handleChange
                                    }
                                />

                                <span className="settings-switch" />
                            </label>
                        </div>

                        <div className="settings-info-box">
                            <span>i</span>

                            <p>
                                현재 단계에서는
                                알림 환경 설정값만
                                저장합니다. 실제
                                알림 발송 기능은
                                백엔드 연동 단계에서
                                구현할 예정입니다.
                            </p>
                        </div>
                    </section>

                    {/* =========================
                        Data
                    ========================= */}

                    <section className="settings-card settings-danger-card">
                        <div className="settings-card-header">
                            <div className="settings-card-icon settings-danger-icon">
                                !
                            </div>

                            <div>
                                <span className="dashboard-card-label">
                                    DATA MANAGEMENT
                                </span>

                                <h2>
                                    데이터 관리
                                </h2>

                                <p>
                                    저장된 FinPilot
                                    데이터를
                                    관리합니다.
                                </p>
                            </div>
                        </div>

                        <div className="settings-data-row">
                            <div>
                                <strong>
                                    금융 데이터
                                    초기화
                                </strong>

                                <p>
                                    저장된 모든 거래
                                    내역과 예산
                                    데이터를
                                    삭제합니다.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="settings-danger-button"
                                onClick={
                                    handleResetFinanceData
                                }
                            >
                                금융 데이터 초기화
                            </button>
                        </div>
                    </section>

                    <div className="settings-bottom-actions">
                        <button
                            type="button"
                            className="settings-reset-button"
                            onClick={
                                handleResetSettings
                            }
                        >
                            기본값으로 되돌리기
                        </button>

                        <button
                            type="submit"
                            className="primary-button settings-save-button"
                        >
                            설정 저장
                        </button>
                    </div>
                </form>
            </main>
        </>
    )
}

export default SettingsPage