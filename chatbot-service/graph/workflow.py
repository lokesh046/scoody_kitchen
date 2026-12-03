"""LangGraph Workflow Compilation for Chatbot Service."""

import time

from langgraph.graph import END, StateGraph
from graph.state import AgentState
from agents.knowledge_agent import knowledge_agent_node
from agents.commerce_agent import commerce_agent_node
from agents.health_agent import health_agent_node
from agents.greeting_agent import greeting_agent_node
from agents.supervisor import route_intent


def router_node(state: dict) -> str:
    """Multi-agent intent router via Supervisor classification engine."""
    messages = state.get("messages", [])
    query = messages[-1]["content"] if messages else ""
    # This is a full extra Gemini call made on every single message before
    # any agent runs — without its own timer it's invisible, silently
    # folded into the router's overall "LangGraph Workflow" total alongside
    # the agent's own work.
    start = time.perf_counter()
    intent = route_intent(query)
    duration = (time.perf_counter() - start) * 1000.0
    print(f"📊 [Router Timer] Intent classification → '{intent}' took {duration:.2f}ms", flush=True)
    return intent


def build_chatbot_graph():
    """Build and compile the multi-agent LangGraph workflow."""
    workflow = StateGraph(AgentState)

    # Register Agent Nodes
    workflow.add_node("knowledge_agent", knowledge_agent_node)
    workflow.add_node("commerce_agent", commerce_agent_node)
    workflow.add_node("health_agent", health_agent_node)
    workflow.add_node("greeting_agent", greeting_agent_node)

    # Conditional Routing Entry Point
    workflow.set_conditional_entry_point(
        router_node,
        {
            "knowledge_agent": "knowledge_agent",
            "commerce_agent": "commerce_agent",
            "health_agent": "health_agent",
            "greeting_agent": "greeting_agent",
        },
    )

    workflow.add_edge("knowledge_agent", END)
    workflow.add_edge("commerce_agent", END)
    workflow.add_edge("health_agent", END)
    workflow.add_edge("greeting_agent", END)

    return workflow.compile()


chatbot_graph = build_chatbot_graph()
