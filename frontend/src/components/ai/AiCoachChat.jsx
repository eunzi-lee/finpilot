import {
    useEffect,
    useRef,
    useState,
} from 'react'
import { createCoachReply } from '../../utils/aiCoachResponse'

const SUGGESTED_QUESTIONS = [
    '이번 달 뭘 줄이면 좋을까?',
    '예산 얼마나 남았어?',
    '가장 많이 쓴 항목은?',
    '내 저축률 어때?',
]

function createMessageId() {
    if (
        typeof crypto !== 'undefined' &&
        typeof crypto.randomUUID === 'function'
    ) {
        return crypto.randomUUID()
    }

    return `${Date.now()}-${Math.random()}`
}

function createWelcomeMessage() {
    return {
        id: createMessageId(),
        role: 'assistant',
        content:
            '안녕하세요! 현재 등록된 거래와 예산 데이터를 기준으로 소비 습관을 분석해드릴게요. 궁금한 내용을 물어보세요.',
    }
}

function wait(milliseconds) {
    return new Promise((resolve) => {
        setTimeout(resolve, milliseconds)
    })
}

function AiCoachChat({
    monthlySummary,
    categoryExpenseData,
    budgetItems,
    budgetSummary,
    selectedMonth,
}) {
    const [messages, setMessages] =
        useState(() => [
            createWelcomeMessage(),
        ])

    const [input, setInput] = useState('')
    const [isAnalyzing, setIsAnalyzing] =
        useState(false)

    const messagesEndRef = useRef(null)

    useEffect(() => {
        setMessages([
            createWelcomeMessage(),
        ])

        setInput('')
        setIsAnalyzing(false)
    }, [selectedMonth])

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: 'smooth',
        })
    }, [messages, isAnalyzing])

    /*
     * FinPilot 답변을 타이핑하듯 출력
     */
    const typeAssistantMessage = async (
        reply,
    ) => {
        const assistantMessageId =
            createMessageId()

        setMessages((previousMessages) => [
            ...previousMessages,
            {
                id: assistantMessageId,
                role: 'assistant',
                content: '',
            },
        ])

        /*
         * 한 글자씩 하면 너무 느리기 때문에
         * 2글자 단위로 자연스럽게 출력
         */
        const chunkSize = 2

        for (
            let index = 0;
            index < reply.length;
            index += chunkSize
        ) {
            const visibleText = reply.slice(
                0,
                index + chunkSize,
            )

            setMessages(
                (previousMessages) =>
                    previousMessages.map(
                        (message) =>
                            message.id ===
                            assistantMessageId
                                ? {
                                      ...message,
                                      content:
                                          visibleText,
                                  }
                                : message,
                    ),
            )

            await wait(18)
        }
    }

    const sendMessage = async (text) => {
        const trimmedMessage = text.trim()

        if (
            !trimmedMessage ||
            isAnalyzing
        ) {
            return
        }

        const userMessage = {
            id: createMessageId(),
            role: 'user',
            content: trimmedMessage,
        }

        setMessages((previousMessages) => [
            ...previousMessages,
            userMessage,
        ])

        setInput('')
        setIsAnalyzing(true)

        /*
         * 현재 거래 / 예산 데이터를 기반으로
         * 답변 내용 생성
         */
        const reply = createCoachReply({
            message: trimmedMessage,
            monthlySummary,
            categoryExpenseData,
            budgetItems,
            budgetSummary,
            selectedMonth,
        })

        /*
         * 금융 데이터 분석 과정처럼 보이도록
         * 약 0.8 ~ 1.3초 정도 대기
         */
        const analyzingDelay =
            800 +
            Math.floor(
                Math.random() * 500,
            )

        await wait(analyzingDelay)

        setIsAnalyzing(false)

        /*
         * 완성된 답변을 바로 띄우지 않고
         * 타이핑 형태로 출력
         */
        await typeAssistantMessage(reply)
    }

    const handleSubmit = (event) => {
        event.preventDefault()

        sendMessage(input)
    }

    const handleKeyDown = (event) => {
        if (
            event.key === 'Enter' &&
            !event.shiftKey
        ) {
            event.preventDefault()

            sendMessage(input)
        }
    }

    return (
        <section className="ai-coach-chat-card">
            <div className="ai-coach-chat-header">
                <div>
                    <span className="dashboard-card-label">
                        ASK FINPILOT
                    </span>

                    <h2>AI에게 물어보기</h2>

                    <p>
                        현재 거래와 예산 데이터를
                        바탕으로 금융 질문에
                        답변해드려요.
                    </p>
                </div>

                <div className="ai-coach-chat-badge">
                    <span>✦</span>
                    FinPilot Coach
                </div>
            </div>

            <div className="ai-coach-suggestions">
                {SUGGESTED_QUESTIONS.map(
                    (question) => (
                        <button
                            key={question}
                            type="button"
                            disabled={
                                isAnalyzing
                            }
                            onClick={() =>
                                sendMessage(
                                    question,
                                )
                            }
                        >
                            {question}
                        </button>
                    ),
                )}
            </div>

            <div className="ai-coach-chat-window">
                {messages.map((message) => (
                    <div
                        key={message.id}
                        className={`ai-coach-chat-message ai-coach-chat-message-${message.role}`}
                    >
                        <div className="ai-coach-chat-avatar">
                            {message.role ===
                            'assistant'
                                ? '✦'
                                : '은'}
                        </div>

                        <div className="ai-coach-chat-bubble">
                            {message.role ===
                                'assistant' && (
                                <span>
                                    FINPILOT
                                </span>
                            )}

                            <p>
                                {message.content}

                                {message.role ===
                                    'assistant' &&
                                    message.content &&
                                    message.id ===
                                        messages[
                                            messages.length -
                                                1
                                        ]?.id &&
                                    !isAnalyzing && (
                                        <span className="ai-coach-typing-cursor">
                                            |
                                        </span>
                                    )}
                            </p>
                        </div>
                    </div>
                ))}

                {isAnalyzing && (
                    <div className="ai-coach-chat-message ai-coach-chat-message-assistant">
                        <div className="ai-coach-chat-avatar">
                            ✦
                        </div>

                        <div className="ai-coach-chat-bubble ai-coach-analyzing-bubble">
                            <span>
                                FINPILOT
                            </span>

                            <div className="ai-coach-analyzing-content">
                                <p>
                                    금융 데이터를
                                    분석하고 있어요
                                </p>

                                <div className="ai-coach-thinking-dots">
                                    <span />
                                    <span />
                                    <span />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            <form
                className="ai-coach-chat-form"
                onSubmit={handleSubmit}
            >
                <textarea
                    value={input}
                    onChange={(event) =>
                        setInput(
                            event.target.value,
                        )
                    }
                    onKeyDown={handleKeyDown}
                    placeholder={
                        isAnalyzing
                            ? 'FinPilot이 데이터를 분석하고 있어요...'
                            : '예: 이번 달에 어떤 지출을 줄이면 좋을까?'
                    }
                    maxLength={300}
                    rows={1}
                    disabled={isAnalyzing}
                />

                <button
                    type="submit"
                    disabled={
                        !input.trim() ||
                        isAnalyzing
                    }
                    aria-label="질문 보내기"
                >
                    {isAnalyzing
                        ? '···'
                        : '↑'}
                </button>
            </form>

            <div className="ai-coach-chat-footer">
                <span>
                    {isAnalyzing
                        ? '현재 금융 데이터를 분석 중입니다.'
                        : 'Enter로 전송 / Shift + Enter로 줄바꿈'}
                </span>

                <span>
                    {input.length}/300
                </span>
            </div>
        </section>
    )
}

export default AiCoachChat