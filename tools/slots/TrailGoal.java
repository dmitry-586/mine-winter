package whiteout;

import java.util.EnumSet;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.goal.GoalSelector;

// Let navigation follow short orders without FollowOwner teleporting the dog.
// Expire automatically on logout or script reload. Swimming has higher priority.
public final class TrailGoal extends Goal {
    private final Mob mob;
    private int until;

    private TrailGoal(Mob mob) {
        this.mob = mob;
        m_7021_(EnumSet.of(Flag.MOVE));
    }

    @Override public boolean m_8036_() {
        return mob.f_19797_ < until;
    }

    public static void direct(Mob mob, GoalSelector selector, int ticks) {
        for (var entry : selector.m_148105_()) {
            if (entry.m_26015_() instanceof TrailGoal trail) {
                trail.until = mob.f_19797_ + ticks;
                return;
            }
        }
        if (ticks > 0) {
            var trail = new TrailGoal(mob);
            trail.until = mob.f_19797_ + ticks;
            selector.m_25352_(1, trail);
        }
    }
}
